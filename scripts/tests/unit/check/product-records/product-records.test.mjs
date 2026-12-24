import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { runProductRecords } from "../../../../check/product-records/product-records.mjs";
import { buildRecordSourceValues } from "../../../../shared/testing/fixtures/record-source-values.mjs";

import { buildInstalledRecordValues } from "../../../../shared/testing/fixtures/installed-record-values.mjs";
import { join } from "node:path";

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
		write(prefix + name + ".json", JSON.stringify(value));
		write(
			prefix + "schemas/" + name.split("/").at(-1) + ".schema.json",
			JSON.stringify(schema),
		);
	};
	const list = { type: "array", items: { type: "object" } };
	const object = { type: "object" };

	for (const name of ["entries", "versions", "renames", "schedules"])
		writeRecord("register/" + name, [], list);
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
		write("data/cloudsoup/" + name + ".json", JSON.stringify(value));
		write(
			"data/cloudsoup/schemas/" + kind + ".schema.json",
			JSON.stringify(schema),
		);
	}
	write(soup + "page-registry.json", '{"pages":{}}');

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
			.map((line) => line.replace(/, \d+ source files$/, ""))
			.join("\n"),
		stderr: "",
	};
};

const checkRejectedRecord = (result, diagnostic) => {
	assert.equal(result.status, 1, result.stderr);
	assert.match(result.stdout, diagnostic);
	assert.match(
		result.stdout.trimEnd(),
		/, [1-9]\d* findings?(?: in cloudsunset)?$/,
	);
};

describe("product records on a small site", () => {
	test("reads each payload and schema in the selected product", () => {
		const { root } = buildSunsetValues();
		const result = run(root, "cloudsunset");

		assert.equal(result.status, 0, result.stdout + result.stderr);
		assert.match(
			result.stdout,
			/^product-records: 9 data files read, 9 schemas read, .*\b0 findings in cloudsunset$/m,
		);
	});

	for (const [rule, path, value, diagnostic] of [
		[
			"a payload without its schema",
			"schemas/source.schema.json",
			null,
			/source\.json.*missing schema/,
		],
		[
			"a schema without its payload",
			"schemas/unused.schema.json",
			"{}",
			/unused\.schema\.json.*no data file/,
		],
		[
			"a non-JSON file in the product data",
			"unexpected.txt",
			"",
			/unexpected\.txt.*unexpected/,
		],
		[
			"a JSON file without a pairing",
			"unindexed.json",
			"{}",
			/unindexed\.json.*unexpected/,
		],
	]) {
		test("refuses " + rule, () => {
			const { root, write } = buildSunsetValues();

			if (value === null) delete root[prefix + path];
			else write(prefix + path, value);
			checkRejectedRecord(run(root, "cloudsunset"), diagnostic);
		});
	}

	test("refuses an empty root", () => {
		checkRejectedRecord(run({}), /read no data files/);
	});

	test("refuses a symlink at a required file even when its target is valid JSON", () => {
		const { root, write } = buildSunsetValues();
		write("linked-source.json", JSON.stringify({ fingerprint }));
		write(prefix + "source.json", root["linked-source.json"]);
		checkRejectedRecord(
			run(root, "cloudsunset", new Set([prefix + "source.json"])),
			/source\.json: expected a regular data or schema file/,
		);
	});

	test("names the file when JSON is malformed", () => {
		const { root, write } = buildSunsetValues();

		write(prefix + "source.json", '{"fingerprint":}');
		checkRejectedRecord(run(root, "cloudsunset"), /source\.json: invalid JSON/);
	});

	test("reject a 63-character fingerprint using the schema pattern", () => {
		const { root, write } = buildSunsetValues();

		write(
			prefix + "source.json",
			JSON.stringify({ fingerprint: "a".repeat(63) }),
		);
		checkRejectedRecord(
			run(root, "cloudsunset"),
			/source\.json: \$\.fingerprint: .*does not match/,
		);
	});

	test("refuses an unsupported schema keyword even when there is no row to validate", () => {
		const { root, write } = buildSunsetValues();

		write(
			prefix + "schemas/schedules.schema.json",
			'{"type":"array","items":{"typo":"object"}}',
		);
		checkRejectedRecord(
			run(root, "cloudsunset"),
			/schedules\.schema\.json: schema #\/items: the keyword "typo"/,
		);
	});

	for (const [spelling, key] of [
		["plain spelling", '"id"'],
		["a Unicode escape", String.raw`"\u0069d"`],
	]) {
		test("refuses a JSON object key repeated with " + spelling, () => {
			const { root, write } = buildSunsetValues();

			write(
				prefix + "task-ids.json",
				`[{"id":"T-sunset-01",${key}:"T-sunset-02"}]`,
			);
			checkRejectedRecord(
				run(root, "cloudsunset"),
				/task-ids\.json: \$\[0\]\.id: duplicate JSON key "id"/,
			);
		});
	}

	test("allows the same key in distinct objects with different identities", () => {
		const { root, write } = buildSunsetValues();

		write(
			prefix + "task-ids.json",
			'[{"id":"T-sunset-01"},{"id":"T-sunset-02"}]',
		);

		const clean = run(root, "cloudsunset");

		assert.equal(clean.status, 0, clean.stdout + clean.stderr);
		assert.match(clean.stdout.trimEnd(), /, 0 findings in cloudsunset$/);
	});

	test("rejects a repeated record identity in distinct objects", () => {
		const { root, write } = buildSunsetValues();

		write(
			prefix + "task-ids.json",
			'[{"id":"T-sunset-01"},{"id":"T-sunset-01"}]',
		);
		checkRejectedRecord(
			run(root, "cloudsunset"),
			/task-ids\.json: \$\[1\]\.id: duplicate.*T-sunset-01/,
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
		test("the " + product + " scope checks its records with " + peer, () => {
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
			assert.match(result.stdout.trimEnd(), /all: 1 checks run, 0 failed$/);
		});

		test("the " + product + " scope requires " + peer + " data", () => {
			const values = buildInstalledRecordValues();

			const stagedRoot = values.root;
			const path = join(stagedRoot, "data", peer);
			const moved = path + "-moved";

			values.move(path, moved);
			try {
				const result = values.check(product);
				assert.equal(result.status, 1, result.stdout + result.stderr);
				assert.ok(
					result.stdout.includes(
						"data/" + peer + "/: missing regular product data directory",
					),
					result.stdout,
				);
				assert.match(result.stdout.trimEnd(), /all: 1 checks run, 1 failed$/);
			} finally {
				values.move(moved, path);
			}
		});
	}
});
