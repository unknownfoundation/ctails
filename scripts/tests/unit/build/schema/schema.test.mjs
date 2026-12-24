import assert from "node:assert/strict";
import { it } from "node:test";
import { runSchemaCommand } from "../../../../build/schema/schema.mjs";

const LEADING_USAGE_PATTERN = /^usage:/;

const LEADING_SCHEMA_JSON_POSITION_PATTERN = /^schema: .*JSON.*position/;

const INPUT = "cards.json";

const OUTPUT = "cards.schema.json";

const CARDS = '[{"card":"table"}]\n';

const prepareSchema = (files) => {
	const readPaths = [];
	const actions = [];
	const run = (...args) =>
		runSchemaCommand(args, {
			readInput: (source, output) => ({
				input: { dev: 1, ino: 2 },
				destination: Object.hasOwn(files, output)
					? { dev: 1, ino: 3 }
					: undefined,
				readContents: () => {
					readPaths.push(source);
					return files[source];
				},
				output,
			}),
			publish: (output, contents) => {
				actions.push(output);
				files[output] = contents;
			},
		});
	return { files, readPaths, actions, run };
};

it("refuses a wrong suffix and writes the schema beside a lawful JSON input", () => {
	const values = prepareSchema({ "cards.txt": CARDS, [INPUT]: CARDS });
	const refused = values.run("cards.txt");
	const written = values.run(INPUT);

	assert.equal(values.files["cards.txt"], CARDS);
	assert.equal(refused.code, 2);
	assert.equal(
		refused.line,
		"usage: node scripts/build/schema/schema.mjs <content file.json>",
	);
	assert.deepEqual(written, {
		code: 0,
		line: "schema: cards.schema.json written",
	});
	assert.equal(values.files[INPUT], CARDS);
	assert.equal(
		JSON.parse(values.files[OUTPUT]).items.properties.card.type,
		"string",
	);
	assert.deepEqual(values.readPaths, [INPUT]);
	assert.deepEqual(values.actions, [OUTPUT]);
});

it("requires exactly one input and preserves an existing schema on usage errors", () => {
	const previous = '{"title":"Existing schema"}\n';
	const values = prepareSchema({ [INPUT]: CARDS, [OUTPUT]: previous });
	const cases = [values.run(), values.run(INPUT, "extra")];

	assert.deepEqual(
		cases.map(({ code }) => code),
		[2, 2],
	);
	for (const { line } of cases) assert.match(line, LEADING_USAGE_PATTERN);
	assert.equal(values.files[INPUT], CARDS);
	assert.equal(values.files[OUTPUT], previous);
	assert.deepEqual(values.readPaths, []);
	assert.deepEqual(values.actions, []);
});

it("requires the shared field and keeps each optional field and its type", () => {
	const values = prepareSchema({
		[INPUT]: JSON.stringify([
			{ shared: 1, front: "table" },
			{ shared: 2, visible: true },
		]),
	});

	assert.equal(values.run(INPUT).code, 0);
	assert.deepEqual(JSON.parse(values.files[OUTPUT]).items, {
		type: "object",
		properties: {
			shared: { type: "integer" },
			front: { type: "string" },
			visible: { type: "boolean" },
		},
		required: ["shared"],
		additionalProperties: false,
	});
});

it("joins integer and fractional samples as number alongside null and repeats the same bytes", () => {
	const values = prepareSchema({ [INPUT]: JSON.stringify([1, 0.25, null]) });
	assert.equal(values.run(INPUT).code, 0);
	const schema = values.files[OUTPUT];

	assert.deepEqual(JSON.parse(schema).items, { type: ["null", "number"] });
	assert.equal(values.run(INPUT).code, 0);
	assert.equal(values.files[OUTPUT], schema);
});

it("treats constructor as an optional own property of type string", () => {
	const values = prepareSchema({
		[INPUT]: JSON.stringify([{ constructor: "table" }, {}]),
	});
	assert.equal(values.run(INPUT).code, 0);
	assert.deepEqual(JSON.parse(values.files[OUTPUT]).items, {
		type: "object",
		properties: { constructor: { type: "string" } },
		additionalProperties: false,
	});
});

it("writes the dialect annotation and leaves empty arrays without an item contract", () => {
	const values = prepareSchema({ [INPUT]: "[]" });
	assert.equal(values.run(INPUT).code, 0);
	assert.deepEqual(JSON.parse(values.files[OUTPUT]), {
		$schema: "https://json-schema.org/draft/2020-12/schema",
		$comment:
			"Written by scripts/build/schema/schema.mjs from cards.json; not edited by hand.",
		type: "array",
	});
});

it("infers a nested object in an array without widening its required fields", () => {
	const values = prepareSchema({
		[INPUT]: '{"groups":[{"names":["Zone"],"size":2},{"names":[]}]}',
	});
	assert.equal(values.run(INPUT).code, 0);
	assert.deepEqual(JSON.parse(values.files[OUTPUT]).properties, {
		groups: {
			type: "array",
			items: {
				type: "object",
				properties: {
					names: { type: "array", items: { type: "string" } },
					size: { type: "integer" },
				},
				required: ["names"],
				additionalProperties: false,
			},
		},
	});
});

it("reports malformed JSON and preserves the previous schema", () => {
	const values = prepareSchema({ [INPUT]: "{", [OUTPUT]: "previous schema" });
	const result = values.run(INPUT);
	assert.equal(result.code, 1);
	assert.match(result.line, LEADING_SCHEMA_JSON_POSITION_PATTERN);
	assert.equal(values.files[OUTPUT], "previous schema");
	assert.deepEqual(values.actions, []);
});

it("names an input read failure and performs no publication", () => {
	const result = runSchemaCommand([INPUT], {
		readInput: () => {
			throw new Error("cards.json: no readable input");
		},
		publish: () => assert.fail("published after a read failure"),
	});
	assert.deepEqual(result, {
		code: 1,
		line: "schema: cards.json: no readable input",
	});
});
