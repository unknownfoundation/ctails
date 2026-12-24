import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { runSchemas } from "../../../../check/schemas/schemas.mjs";
import { buildCheckValues } from "../../../../shared/testing/fixtures/check-values.mjs";

const BALLOON_SCHEMA_READ_FAILURE_PATTERN =
	/^schemas: 0 content files read, 1 finding in balloon$/;

const SERVICES_JSON_DIGIT_PATTERN = /services\.mjs\[\d+\]/;

const UNKNOWN_AREA_SCHEMA_RULE_PATTERN =
	/^schemas: src\/soup\/config\/records\/content\/areas\.schema\.json: .*unknownRule/;

const AREAS_JSON_DIGIT_PATTERN = /areas\.mjs\[\d+\]/;

const inspect = (files, { args = [] } = {}) => {
	const context = buildCheckValues(files, args[0]);
	const report = runSchemas(context, () => undefined);
	return { ...report, last: report.lines.at(-1) };
};

const SCHEMA = {
	type: "object",
	additionalProperties: false,
	required: ["name"],
	properties: { name: { type: "string" } },
};

const buildTree = (changes = {}) => ({
	"src/soup/config/records/content/areas.mjs": { name: "Storage" },
	"src/soup/config/records/content/areas.schema.json": SCHEMA,
	...changes,
});

it("allows an annotation in the schema and names the content count", () => {
	const result = inspect(
		buildTree({
			"src/soup/config/records/content/areas.schema.json": {
				...SCHEMA,
				$comment: "An authored note",
			},
		}),
	);

	assert.equal(result.code, 0);
	assert.equal(result.last, "schemas: 1 content files read, 0 findings");
});

for (const file of ["areas.mjs", "areas.schema.json"]) {
	it(`raises a parse error for invalid JSON in ${file}`, () => {
		assert.throws(
			() =>
				inspect(
					buildTree({ [`src/soup/config/records/content/${file}`]: "{" }),
				),
			SyntaxError,
		);
	});
}

describe("schemas check", () => {
	it("names only the second record and its forbidden field", () => {
		const file = "src/soup/config/records/content/areas.mjs";
		const run = (second) =>
			inspect(
				buildTree({
					[file]: [{ name: "Storage" }, second],
					"src/soup/config/records/content/areas.schema.json": {
						type: "array",
						items: SCHEMA,
					},
				}),
			);
		const planted = run({ name: "Compute", extra: true });

		assert.equal(planted.code, 1, planted.stderr);
		assert.deepEqual(planted.lines, [
			`schemas: ${file}: areas.mjs[1]: must NOT have additional properties ({"additionalProperty":"extra"})`,
			"schemas: 1 content files read, 1 finding",
		]);

		const lawful = run({ name: "Compute" });

		assert.equal(lawful.code, 0, lawful.stderr);
		assert.equal(lawful.last, "schemas: 1 content files read, 0 findings");
	});

	it("ends red, naming the reason, on a tree with no content file, and on a run narrowed to a site with none", () => {
		const empty = inspect({});

		assert.equal(empty.code, 1);
		assert.ok(
			empty.lines.includes(
				"schemas: read no content files: no app holds a content/ file",
			),
		);

		const narrowed = inspect(buildTree({ "src/balloon/x.mjs": "// x\n" }), {
			args: ["balloon"],
		});

		assert.match(narrowed.last, BALLOON_SCHEMA_READ_FAILURE_PATTERN);
	});

	it("finds a content file with no schema beside it", () => {
		const result = inspect({
			"src/soup/config/records/content/areas.mjs": { name: "Storage" },
		});

		assert.ok(
			result.lines.includes(
				"schemas: src/soup/config/records/content/areas.mjs: no schema beside it (areas.schema.json)",
			),
		);
	});

	it("finds a value of the wrong type and a key the schema does not name", () => {
		const result = inspect(
			buildTree({
				"src/soup/config/records/content/areas.mjs": { name: 3, extra: true },
			}),
		);

		assert.equal(result.code, 1);
		assert.equal(
			result.lines.filter((line) =>
				line.startsWith("schemas: src/soup/config/records/content/areas.mjs:"),
			).length,
			2,
		);
	});

	it("names an unsupported schema rule as a problem of the schema file", () => {
		const result = inspect(
			buildTree({
				"src/soup/config/records/content/areas.schema.json": {
					...SCHEMA,
					unknownRule: true,
				},
			}),
		);

		assert.equal(result.code, 1, result.stderr);
		assert.match(result.lines[0], UNKNOWN_AREA_SCHEMA_RULE_PATTERN);
		assert.equal(result.last, "schemas: 1 content files read, 1 finding");
	});

	const content = "src/soup/config/records/content/";
	const buildInvalidRecords = (name, count) => ({
		[`${content + name}.mjs`]: Array.from({ length: count }, () => ({})),
		[`${content + name}.schema.json`]: { type: "array", items: SCHEMA },
	});

	for (const [total, excess] of [
		[20, null],
		[21, "and 1 more"],
		[22, "and 2 more"],
	]) {
		it(`prints twenty record errors and reports all ${total} findings`, () => {
			const result = inspect(buildInvalidRecords("areas", total));

			assert.equal(result.code, 1, result.stderr);
			assert.equal(
				result.lines.filter((line) => AREAS_JSON_DIGIT_PATTERN.test(line))
					.length,
				20,
			);
			assert.deepEqual(
				result.lines.filter((line) => line.includes("areas.mjs: and ")),
				excess === null ? [] : [`schemas: ${content}areas.mjs: ${excess}`],
			);
			assert.equal(
				result.last,
				`schemas: 1 content files read, ${total} findings`,
			);
		});
	}

	it("caps detail independently for each content file and counts every finding", () => {
		const result = inspect({
			...buildInvalidRecords("areas", 22),
			...buildInvalidRecords("services", 25),
		});

		assert.equal(result.code, 1, result.stderr);
		assert.equal(
			result.lines.filter((line) => AREAS_JSON_DIGIT_PATTERN.test(line)).length,
			20,
		);
		assert.equal(
			result.lines.filter((line) => SERVICES_JSON_DIGIT_PATTERN.test(line))
				.length,
			20,
		);
		assert.ok(
			result.lines.includes(`schemas: ${content}areas.mjs: and 2 more`),
		);
		assert.ok(
			result.lines.includes(`schemas: ${content}services.mjs: and 5 more`),
		);
		assert.equal(result.last, "schemas: 2 content files read, 47 findings");
	});
});
