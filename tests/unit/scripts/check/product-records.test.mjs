// Exercise the product check entry point on a small standalone register.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
	mkdtempSync,
	mkdirSync,
	rmSync,
	symlinkSync,
	writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { describe, test } from "node:test";
import { fileURLToPath } from "node:url";
import { readCheckOutput } from "../../checks/tree.mjs";

const entry = fileURLToPath(
	new URL("../../../../scripts/check/product-records.mjs", import.meta.url),
);
const prefix = "data/cloudsunset/";
const soup = "src/cloudsoup/";
const fingerprint = "a".repeat(64);

// This site has an empty register. Its only display settings are the registered landing page and an empty alias list.
function sunset(t) {
	const root = mkdtempSync(join(tmpdir(), "product-records-"));
	t.after(() => rmSync(root, { recursive: true, force: true }));
	const write = (name, text) => {
		const file = join(root, name);
		mkdirSync(dirname(file), { recursive: true });
		writeFileSync(file, text);
	};
	const record = (name, value, schema) => {
		write(prefix + name + ".json", JSON.stringify(value));
		write(
			prefix + "schemas/" + name.split("/").at(-1) + ".schema.json",
			JSON.stringify(schema),
		);
	};
	const list = { type: "array", items: { type: "object" } };
	const object = { type: "object" };
	for (const name of ["entries", "versions", "renames", "schedules"])
		record("register/" + name, [], list);
	record(
		"register/index",
		{ anchors: [], checkedField: "cloudsunset/register.json#checked_on" },
		object,
	);
	record(
		"about/site",
		{ assets: [], aws: {}, ref: "cloudsunset/index.json#site" },
		object,
	);
	record(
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
	record("task-ids", [{ id: "T-sunset-01" }], list);
	record(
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
	write(soup + "pages.json", '{"pages":{}}');
	return { root, write };
}

function run(root, ...args) {
	const result = spawnSync(
		process.execPath,
		[entry, "--root=" + root, ...args],
		{ encoding: "utf8" },
	);
	assert.ifError(result.error);
	return { ...result, stdout: readCheckOutput(result.stdout).lines.join("\n") };
}

function rejects(result, diagnostic) {
	assert.equal(result.status, 1, result.stderr);
	assert.match(result.stdout, diagnostic);
	assert.match(
		result.stdout.trimEnd(),
		/, [1-9]\d* findings?(?: in cloudsunset)?$/,
	);
}

describe("product records on a small site", () => {
	test("DC.01 reads each payload and schema in the selected product", (t) => {
		const { root } = sunset(t);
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
		test("DC.01 refuses " + rule, (t) => {
			const { root, write } = sunset(t);
			if (value === null) rmSync(join(root, prefix, path));
			else write(prefix + path, value);
			rejects(run(root, "cloudsunset"), diagnostic);
		});
	}

	test("DC.01 refuses an empty root", (t) => {
		const root = mkdtempSync(join(tmpdir(), "product-records-empty-"));
		t.after(() => rmSync(root, { recursive: true, force: true }));
		rejects(run(root), /read no data files/);
	});

	test("DC.01 refuses a symlink at a required file even when its target is valid JSON", (t) => {
		const { root, write } = sunset(t);
		const file = join(root, prefix, "source.json");
		rmSync(file);
		write("linked-source.json", JSON.stringify({ fingerprint }));
		symlinkSync(join(root, "linked-source.json"), file);
		rejects(
			run(root, "cloudsunset"),
			/source\.json: expected a regular data or schema file/,
		);
	});

	test("DC.02 names the file when JSON is malformed", (t) => {
		const { root, write } = sunset(t);
		write(prefix + "source.json", '{"fingerprint":}');
		rejects(run(root, "cloudsunset"), /source\.json: invalid JSON/);
	});

	test("DC.02 and DC.07 reject a 63-character fingerprint using the schema pattern", (t) => {
		const { root, write } = sunset(t);
		write(
			prefix + "source.json",
			JSON.stringify({ fingerprint: "a".repeat(63) }),
		);
		rejects(
			run(root, "cloudsunset"),
			/source\.json: \$\.fingerprint: .*does not match/,
		);
	});

	test("DC.02 refuses an unsupported schema keyword even when there is no row to validate", (t) => {
		const { root, write } = sunset(t);
		write(
			prefix + "schemas/schedules.schema.json",
			'{"type":"array","items":{"typo":"object"}}',
		);
		rejects(
			run(root, "cloudsunset"),
			/schedules\.schema\.json: schema #\/items: the keyword "typo"/,
		);
	});

	for (const [spelling, key] of [
		["plain spelling", '"id"'],
		["a Unicode escape", String.raw`"\u0069d"`],
	]) {
		test(
			"DC.05 F10 refuses a JSON object key repeated with " + spelling,
			(t) => {
				const { root, write } = sunset(t);
				write(
					prefix + "task-ids.json",
					`[{"id":"T-sunset-01",${key}:"T-sunset-02"}]`,
				);
				rejects(
					run(root, "cloudsunset"),
					/task-ids\.json: \$\[0\]\.id: duplicate JSON key "id"/,
				);
			},
		);
	}

	test("DC.05 allows the same key in distinct objects with different identities", (t) => {
		const { root, write } = sunset(t);
		write(
			prefix + "task-ids.json",
			'[{"id":"T-sunset-01"},{"id":"T-sunset-02"}]',
		);
		const clean = run(root, "cloudsunset");
		assert.equal(clean.status, 0, clean.stdout + clean.stderr);
		assert.match(clean.stdout.trimEnd(), /, 0 findings in cloudsunset$/);
	});

	test("DC.05 rejects a repeated record identity in distinct objects", (t) => {
		const { root, write } = sunset(t);
		write(
			prefix + "task-ids.json",
			'[{"id":"T-sunset-01"},{"id":"T-sunset-01"}]',
		);
		rejects(
			run(root, "cloudsunset"),
			/task-ids\.json: \$\[1\]\.id: duplicate.*T-sunset-01/,
		);
	});
});
