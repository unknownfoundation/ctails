// Exercise the generator's file contract through its command entry.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { linkSync, readFileSync, readdirSync, symlinkSync } from "node:fs";
import { join } from "node:path";
import { after, describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import { makeTree, removeTrees } from "../checks/tree.mjs";

const GENERATOR = fileURLToPath(
	new URL("../../../scripts/generate/schema.mjs", import.meta.url),
);
const CARDS = '[{"card":"table"}]\n';
const OUTPUT = "cards.schema.json";

function generate(root, ...args) {
	const env = { ...process.env };
	delete env.NODE_TEST_CONTEXT;
	const result = spawnSync(process.execPath, [GENERATOR, ...args], {
		cwd: root,
		encoding: "utf8",
		env,
	});
	if (result.error) throw result.error;
	return result;
}

describe("Schema generator", () => {
	after(removeTrees);

	it("N020 refuses a wrong suffix and writes the schema beside a lawful JSON input", () => {
		const root = makeTree({ "cards.txt": CARDS, "cards.json": CARDS });
		const refused = generate(root, "cards.txt");
		const written = generate(root, "cards.json");

		assert.equal(readFileSync(join(root, "cards.txt"), "utf8"), CARDS);
		assert.equal(refused.status, 2);
		assert.match(
			refused.stderr,
			/^usage: node scripts\/generate\/schema.mjs <content file.json>$/m,
		);
		assert.equal(written.status, 0, written.stderr);
		assert.equal(written.stdout.trim(), "schema: cards.schema.json written");
		assert.equal(readFileSync(join(root, "cards.json"), "utf8"), CARDS);
		assert.equal(
			JSON.parse(readFileSync(join(root, OUTPUT), "utf8")).items.properties.card
				.type,
			"string",
		);
		assert.deepEqual(
			readdirSync(root).sort(),
			["cards.json", OUTPUT, "cards.txt", "src"].sort(),
		);
	});

	it("N021 requires exactly one input and preserves an existing schema on usage errors", () => {
		const previous = '{"title":"Existing schema"}\n';
		const root = makeTree({ "cards.json": CARDS, [OUTPUT]: previous });
		const results = [generate(root), generate(root, "cards.json", "extra")];

		assert.deepEqual(
			results.map(({ status }) => status),
			[2, 2],
		);
		for (const { stderr } of results) assert.match(stderr, /^usage:/m);
		assert.equal(readFileSync(join(root, "cards.json"), "utf8"), CARDS);
		assert.equal(readFileSync(join(root, OUTPUT), "utf8"), previous);
	});

	it("N022 requires the shared field and keeps each optional field and its type", () => {
		const root = makeTree({
			"cards.json": [
				{ shared: 1, front: "table" },
				{ shared: 2, visible: true },
			],
		});
		const result = generate(root, "cards.json");

		assert.equal(result.status, 0, result.stderr);
		assert.deepEqual(
			JSON.parse(readFileSync(join(root, OUTPUT), "utf8")).items,
			{
				type: "object",
				properties: {
					shared: { type: "integer" },
					front: { type: "string" },
					visible: { type: "boolean" },
				},
				required: ["shared"],
				additionalProperties: false,
			},
		);
	});

	it("N023 joins integer and fractional samples as number alongside null and repeats the same bytes", () => {
		const root = makeTree({ "cards.json": [1, 0.25, null] });
		const first = generate(root, "cards.json");
		assert.equal(first.status, 0, first.stderr);
		const schema = readFileSync(join(root, OUTPUT), "utf8");
		assert.deepEqual(JSON.parse(schema).items, { type: ["null", "number"] });

		const second = generate(root, "cards.json");
		assert.equal(second.status, 0, second.stderr);
		assert.equal(readFileSync(join(root, OUTPUT), "utf8"), schema);
	});

	it("N040 treats constructor as an optional own property of type string", () => {
		const root = makeTree({ "cards.json": [{ constructor: "table" }, {}] });
		const result = generate(root, "cards.json");

		assert.equal(result.status, 0, result.stderr);
		assert.deepEqual(
			JSON.parse(readFileSync(join(root, OUTPUT), "utf8")).items,
			{
				type: "object",
				properties: { constructor: { type: "string" } },
				additionalProperties: false,
			},
		);
	});

	for (const [name, link] of [
		["symbolic link", symlinkSync],
		["hard link", linkSync],
	]) {
		it(`R01 refuses a schema destination that is a ${name} to the input and accepts a regular destination`, () => {
			const root = makeTree({ "cards.json": CARDS });
			const input = join(root, "cards.json");
			link(input, join(root, OUTPUT));
			const lawful = makeTree({ "cards.json": CARDS, [OUTPUT]: "{}\n" });

			const refused = generate(root, "cards.json");
			const written = generate(lawful, "cards.json");

			assert.equal(readFileSync(input, "utf8"), CARDS);
			assert.equal(refused.status, 1);
			assert.match(refused.stderr, /schema destination aliases the input/);
			assert.equal(written.status, 0, written.stderr);
			assert.equal(readFileSync(join(lawful, "cards.json"), "utf8"), CARDS);
			assert.equal(
				JSON.parse(readFileSync(join(lawful, OUTPUT), "utf8")).items.properties
					.card.type,
				"string",
			);
		});
	}

	it("R01 refuses when the input is a symbolic link to the schema destination", () => {
		const root = makeTree({ [OUTPUT]: CARDS });
		symlinkSync(OUTPUT, join(root, "cards.json"));
		const refused = generate(root, "cards.json");

		assert.equal(readFileSync(join(root, "cards.json"), "utf8"), CARDS);
		assert.equal(readFileSync(join(root, OUTPUT), "utf8"), CARDS);
		assert.equal(refused.status, 1);
		assert.match(refused.stderr, /schema destination aliases the input/);
	});
});
