import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { runProductRecords } from "../../../../check/product-records/product-records.mjs";
import { buildRecordSourceValues } from "../../../../shared/testing/fixtures/record-source-values.mjs";

import { buildInstalledRecordValues } from "../../../../shared/testing/fixtures/installed-record-values.mjs";
import { join } from "node:path";

const TRAILING_DIGIT_SOURCE_FILES_PATTERN = /, \d+ source files$/;
const SUNSET_RECORD_FINDINGS_PATTERN =
	/, [1-9]\d* findings?(?: in cloudsunset)?$/;
const SUNSET_CLEAN_RECORD_SUMMARY_PATTERN =
	/^product-records: 9 data files read, 9 schemas read, .*\b0 findings in cloudsunset$/m;
const SOURCE_JSON_MISSING_SCHEMA_PATTERN = /source\.json.*missing schema/;
const UNUSED_SCHEMA_JSON_NO_DATA_FILE_PATTERN =
	/unused\.schema\.json.*no data file/;
const UNEXPECTED_TXT_PATTERN = /unexpected\.txt.*unexpected/;
const UNINDEXED_JSON_UNEXPECTED_PATTERN = /unindexed\.json.*unexpected/;
const READ_NO_DATA_FILES_PATTERN = /read no data files/;
const SOURCE_JSON_EXPECTED_REGULAR_DATA_OR_SCHEMA_FILE_PATTERN =
	/source\.json: expected a regular data or schema file/;
const SOURCE_JSON_INVALID_PATTERN = /source\.json: invalid JSON/;
const SOURCE_JSON_FINGERPRINT_DOES_NOT_MATCH_PATTERN =
	/source\.json: \$\.fingerprint: .*does not match/;
const SCHEDULES_SCHEMA_JSON_ITEMS_THE_KEYWORD_TYPO_PATTERN =
	/schedules\.schema\.json: schema #\/items: the keyword "typo"/;
const TASK_IDS_JSON_0_ID_DUPLICATE_KEY_PATTERN =
	/task-ids\.json: \$\[0\]\.id: duplicate JSON key "id"/;
const TRAILING_0_FINDINGS_IN_CLOUDSUNSET_PATTERN =
	/, 0 findings in cloudsunset$/;
const TASK_IDS_JSON_1_ID_DUPLICATE_SUNSET_01_PATTERN =
	/task-ids\.json: \$\[1\]\.id: duplicate.*T-sunset-01/;
const TRAILING_ALL_1_CHECKS_RUN_0_FAILED_PATTERN =
	/all: 1 checks run, 0 failed$/;
const TRAILING_ALL_1_CHECKS_RUN_FAILED_PATTERN = /all: 1 checks run, 1 failed$/;

const prefix = "data/cloudsunset/";
const soup = "src/cloudsoup/";
const fingerprint = "a".repeat(64);

// This site has an empty register. Its only display settings are the registered landing page and an empty alias list.
const buildSunsetValues = () => {
	const root = {};
	const write = (name, text) => {
		root[name] = text;
	};
	const writeRecord = (name, value, schema) => {
		write(`${prefix + name}.json`, JSON.stringify(value));
		write(
			`${prefix}schemas/${name.split("/").at(-1)}.schema.json`,
			JSON.stringify(schema),
		);
	};
	const list = { type: "array", items: { type: "object" } };
	const object = { type: "object" };

	for (const name of ["entries", "versions", "renames", "schedules"])
		writeRecord(`register/${name}`, [], list);
	writeRecord(
		"register/index",
		{ anchors: [], checkedField: "cloudsunset/register.json#checked_on" },
		object,
	);
	writeRecord(
		"about/site",
		{ assets: [], aws: {}, ref: "cloudsunset/index.json#site" },
		object,
	);
	writeRecord(
		"closed-sets",
		[
			{
				product: "cloudsunset",
				schema: "index",
				field: "product",
				alternative: null,
				values: ["cloudsunset"],
				nullable: false,
			},
		],
		list,
	);
	writeRecord("task-ids", [{ id: "T-sunset-01" }], list);
	writeRecord(
		"source",
		{ fingerprint },
		{
			type: "object",
			properties: {
				fingerprint: { type: "string", pattern: "^[a-f0-9]{64}$" },
			},
			required: ["fingerprint"],
			additionalProperties: false,
		},
	);
	write("src/cloudsunset/config/rename-anchors.json", "[]");
	for (const [name, value, schema] of [
		["index", { areas: ["storage"], assets: [], aws: {} }, object],
		["areas/storage", { terms: [], systems: [], groups: [] }, object],
		["cards/storage", [], list],
		["search/uncovered", [], list],
		["closed-sets", [], list],
		["task-ids", [], list],
		["source", { fingerprint }, object],
	]) {
		const kind =
			{
				"areas/storage": "area",
				"cards/storage": "cards",
				"search/uncovered": "uncovered",
			}[name] ?? name;
		write(`data/cloudsoup/${name}.json`, JSON.stringify(value));
		write(`data/cloudsoup/schemas/${kind}.schema.json`, JSON.stringify(schema));
	}
	write(`${soup}page-registry.json`, '{"pages":{}}');

	return { root, write };
};

const run = (files, product, linkedPaths) => {
	const { context, sources } = buildRecordSourceValues(files, product, {
		linkedPaths,
	});
	const result = runProductRecords(context, { sources });
	assert.ok(result);
	return {
		status: result.code,
		stdout: result.lines
			.map((line) => line.replace(TRAILING_DIGIT_SOURCE_FILES_PATTERN, ""))
			.join("\n"),
		stderr: "",
	};
};

const checkRejectedRecord = (result, diagnostic) => {
	assert.equal(result.status, 1, result.stderr);
	assert.match(result.stdout, diagnostic);
	assert.match(result.stdout.trimEnd(), SUNSET_RECORD_FINDINGS_PATTERN);
};

describe("product records on a small site", () => {
	test("reads each payload and schema in the selected product", () => {
		const { root } = buildSunsetValues();
		const result = run(root, "cloudsunset");

		assert.equal(result.status, 0, result.stdout + result.stderr);
		assert.match(result.stdout, SUNSET_CLEAN_RECORD_SUMMARY_PATTERN);
	});

	for (const [rule, path, value, diagnostic] of [
		[
			"a payload without its schema",
			"schemas/source.schema.json",
			null,
			new RegExp(SOURCE_JSON_MISSING_SCHEMA_PATTERN),
		],
		[
			"a schema without its payload",
			"schemas/unused.schema.json",
			"{}",
			new RegExp(UNUSED_SCHEMA_JSON_NO_DATA_FILE_PATTERN),
		],
		[
			"a non-JSON file in the product data",
			"unexpected.txt",
			"",
			new RegExp(UNEXPECTED_TXT_PATTERN),
		],
		[
			"a JSON file without a pairing",
			"unindexed.json",
			"{}",
			new RegExp(UNINDEXED_JSON_UNEXPECTED_PATTERN),
		],
	]) {
		test(`refuses ${rule}`, () => {
			const { root, write } = buildSunsetValues();

			if (value === null) delete root[prefix + path];
			else write(prefix + path, value);
			checkRejectedRecord(run(root, "cloudsunset"), diagnostic);
		});
	}

	test("refuses an empty root", () => {
		checkRejectedRecord(run({}), new RegExp(READ_NO_DATA_FILES_PATTERN));
	});

	test("refuses a symlink at a required file even when its target is valid JSON", () => {
		const { root, write } = buildSunsetValues();
		write("linked-source.json", JSON.stringify({ fingerprint }));
		write(`${prefix}source.json`, root["linked-source.json"]);
		checkRejectedRecord(
			run(root, "cloudsunset", new Set([`${prefix}source.json`])),
			new RegExp(SOURCE_JSON_EXPECTED_REGULAR_DATA_OR_SCHEMA_FILE_PATTERN),
		);
	});

	test("names the file when JSON is malformed", () => {
		const { root, write } = buildSunsetValues();

		write(`${prefix}source.json`, '{"fingerprint":}');
		checkRejectedRecord(
			run(root, "cloudsunset"),
			new RegExp(SOURCE_JSON_INVALID_PATTERN),
		);
	});

	test("reject a 63-character fingerprint using the schema pattern", () => {
		const { root, write } = buildSunsetValues();

		write(
			`${prefix}source.json`,
			JSON.stringify({ fingerprint: "a".repeat(63) }),
		);
		checkRejectedRecord(
			run(root, "cloudsunset"),
			new RegExp(SOURCE_JSON_FINGERPRINT_DOES_NOT_MATCH_PATTERN),
		);
	});

	test("refuses an unsupported schema keyword even when there is no row to validate", () => {
		const { root, write } = buildSunsetValues();

		write(
			`${prefix}schemas/schedules.schema.json`,
			'{"type":"array","items":{"typo":"object"}}',
		);
		checkRejectedRecord(
			run(root, "cloudsunset"),
			new RegExp(SCHEDULES_SCHEMA_JSON_ITEMS_THE_KEYWORD_TYPO_PATTERN),
		);
	});

	for (const [spelling, key] of [
		["plain spelling", '"id"'],
		["a Unicode escape", String.raw`"\u0069d"`],
	]) {
		test(`refuses a JSON object key repeated with ${spelling}`, () => {
			const { root, write } = buildSunsetValues();

			write(
				`${prefix}task-ids.json`,
				`[{"id":"T-sunset-01",${key}:"T-sunset-02"}]`,
			);
			checkRejectedRecord(
				run(root, "cloudsunset"),
				new RegExp(TASK_IDS_JSON_0_ID_DUPLICATE_KEY_PATTERN),
			);
		});
	}

	test("allows the same key in distinct objects with different identities", () => {
		const { root, write } = buildSunsetValues();

		write(
			`${prefix}task-ids.json`,
			'[{"id":"T-sunset-01"},{"id":"T-sunset-02"}]',
		);

		const clean = run(root, "cloudsunset");

		assert.equal(clean.status, 0, clean.stdout + clean.stderr);
		assert.match(
			clean.stdout.trimEnd(),
			TRAILING_0_FINDINGS_IN_CLOUDSUNSET_PATTERN,
		);
	});

	test("rejects a repeated record identity in distinct objects", () => {
		const { root, write } = buildSunsetValues();

		write(
			`${prefix}task-ids.json`,
			'[{"id":"T-sunset-01"},{"id":"T-sunset-01"}]',
		);
		checkRejectedRecord(
			run(root, "cloudsunset"),
			new RegExp(TASK_IDS_JSON_1_ID_DUPLICATE_SUNSET_01_PATTERN),
		);
	});
});

describe("record scopes", () => {
	const balloonInventory = { files: 22, schemas: 7 };
	const forestInventory = { files: 20, schemas: 20 };
	const soupInventory = { files: 37, schemas: 7 };
	const sunsetInventory = { files: 9, schemas: 9 };

	for (const [product, peer, { files, schemas }] of [
		["cloudballoon", "cloudsoup", balloonInventory],
		["cloudforest", "cloudsoup", forestInventory],
		["cloudsoup", "cloudsunset", soupInventory],
		["cloudsunset", "cloudsoup", sunsetInventory],
	]) {
		test(`the ${product} scope checks its records with ${peer}`, () => {
			const values = buildInstalledRecordValues();

			const result = values.check(product);

			assert.equal(result.status, 0, result.stdout + result.stderr);
			assert.match(
				result.stdout,
				new RegExp(
					`^product-records: ${files} data files read, ${schemas} schemas read, .*0 findings in ${product}, [1-9][0-9]* source files$`,
					"m",
				),
			);
			assert.match(
				result.stdout.trimEnd(),
				TRAILING_ALL_1_CHECKS_RUN_0_FAILED_PATTERN,
			);
		});

		test(`the ${product} scope requires ${peer} data`, () => {
			const values = buildInstalledRecordValues();

			const stagedRoot = values.root;
			const path = join(stagedRoot, "data", peer);
			const moved = `${path}-moved`;

			values.move(path, moved);
			try {
				const result = values.check(product);
				assert.equal(result.status, 1, result.stdout + result.stderr);
				assert.ok(
					result.stdout.includes(
						`data/${peer}/: missing regular product data directory`,
					),
					result.stdout,
				);
				assert.match(
					result.stdout.trimEnd(),
					TRAILING_ALL_1_CHECKS_RUN_FAILED_PATTERN,
				);
			} finally {
				values.move(moved, path);
			}
		});
	}
});
