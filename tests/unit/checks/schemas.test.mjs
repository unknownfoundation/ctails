// Unit tests of the schemas check (scripts/check/schemas.mjs), on made trees. Claims, from its header:
//   2. A tree with no content file ends red with the reason, a run narrowed to a site with no content/ included.
//   3. A content file with no schema beside it, a value of the wrong type and a key the schema does not name are findings.
import { describe, it, after } from "node:test";
import assert from "node:assert/strict";
import { makeTree, runCheck, removeTrees } from "./tree.mjs";

const SCHEMA = {
	type: "object",
	additionalProperties: false,
	required: ["name"],
	properties: { name: { type: "string" } },
};
const tree = (changes = {}) =>
	makeTree({
		"data/soup/content/areas.json": { name: "Storage" },
		"data/soup/content/areas.schema.json": SCHEMA,
		...changes,
	});

describe("schemas check", () => {
	after(removeTrees);

	it("N162 names only the second record and its forbidden field", () => {
		const file = "data/soup/content/areas.json";
		const run = (second) =>
			runCheck(
				"schemas",
				tree({
					[file]: [{ name: "Storage" }, second],
					"data/soup/content/areas.schema.json": {
						type: "array",
						items: SCHEMA,
					},
				}),
			);
		const planted = run({ name: "Compute", extra: true });
		assert.equal(planted.code, 1, planted.stderr);
		assert.deepEqual(planted.lines, [
			`schemas: ${file}: areas.json[1]: holds "extra", which the schema does not name`,
			"schemas: 1 content files read, 1 finding",
		]);
		const lawful = run({ name: "Compute" });
		assert.equal(lawful.code, 0, lawful.stderr);
		assert.equal(lawful.last, "schemas: 1 content files read, 0 findings");
	});

	it("ends green on a content file that holds to its schema, naming the files read", () => {
		const result = runCheck("schemas", tree());
		assert.equal(result.code, 0);
		assert.equal(result.last, "schemas: 1 content files read, 0 findings");
	});

	it("ends red, naming the reason, on a tree with no content file, and on a run narrowed to a site with none", () => {
		const empty = runCheck("schemas", makeTree());
		assert.equal(empty.code, 1);
		assert.ok(
			empty.lines.includes(
				"schemas: read no content files: no app holds a content/ file",
			),
		);
		const narrowed = runCheck(
			"schemas",
			tree({ "src/balloon/x.mjs": "// x\n" }),
			["balloon"],
		);
		assert.match(
			narrowed.last,
			/^schemas: 0 content files read, 1 finding in balloon$/,
		);
	});

	it("finds a content file with no schema beside it", () => {
		const result = runCheck(
			"schemas",
			makeTree({ "data/soup/content/areas.json": { name: "Storage" } }),
		);
		assert.ok(
			result.lines.includes(
				"schemas: data/soup/content/areas.json: no schema beside it (areas.schema.json)",
			),
		);
	});

	it("finds a value of the wrong type and a key the schema does not name", () => {
		const result = runCheck(
			"schemas",
			tree({ "data/soup/content/areas.json": { name: 3, extra: true } }),
		);
		assert.equal(result.code, 1);
		assert.equal(
			result.lines.filter((line) =>
				line.startsWith("schemas: data/soup/content/areas.json:"),
			).length,
			2,
		);
	});

	it("names an unsupported schema rule as a problem of the schema file", () => {
		const result = runCheck(
			"schemas",
			tree({
				"data/soup/content/areas.schema.json": { ...SCHEMA, unknownRule: true },
			}),
		);
		assert.equal(result.code, 1, result.stderr);
		assert.match(
			result.lines[0],
			/^schemas: data\/soup\/content\/areas\.schema\.json: .*unknownRule/,
		);
		assert.equal(result.last, "schemas: 1 content files read, 1 finding");
	});

	const content = "data/soup/content/";
	const invalidRecords = (name, count) => ({
		[content + name + ".json"]: Array.from({ length: count }, () => ({})),
		[content + name + ".schema.json"]: { type: "array", items: SCHEMA },
	});

	for (const [total, excess] of [
		[20, null],
		[21, "and 1 more"],
		[22, "and 2 more"],
	]) {
		it(`prints twenty record errors and reports all ${total} findings`, () => {
			const result = runCheck(
				"schemas",
				makeTree(invalidRecords("areas", total)),
			);
			assert.equal(result.code, 1, result.stderr);
			assert.equal(
				result.lines.filter((line) => /areas\.json\[\d+\]/.test(line)).length,
				20,
			);
			assert.deepEqual(
				result.lines.filter((line) => line.includes("areas.json: and ")),
				excess === null ? [] : [`schemas: ${content}areas.json: ${excess}`],
			);
			assert.equal(
				result.last,
				`schemas: 1 content files read, ${total} findings`,
			);
		});
	}

	it("caps detail independently for each content file and counts every finding", () => {
		const result = runCheck(
			"schemas",
			makeTree({
				...invalidRecords("areas", 22),
				...invalidRecords("services", 25),
			}),
		);
		assert.equal(result.code, 1, result.stderr);
		assert.equal(
			result.lines.filter((line) => /areas\.json\[\d+\]/.test(line)).length,
			20,
		);
		assert.equal(
			result.lines.filter((line) => /services\.json\[\d+\]/.test(line)).length,
			20,
		);
		assert.ok(
			result.lines.includes(`schemas: ${content}areas.json: and 2 more`),
		);
		assert.ok(
			result.lines.includes(`schemas: ${content}services.json: and 5 more`),
		);
		assert.equal(result.last, "schemas: 2 content files read, 47 findings");
	});
});
