import assert from "node:assert/strict";
import { it } from "node:test";
import { readStoredProgress } from "../../../../src/cloudforest/adapters/read-stored-progress.mjs";

it("reads the named store entry, validates its envelope and preserves its record", () => {
	const record = { v: 2, fingerprint: "area", ids: ["one"] };
	const entries = new Map([
		["area", JSON.stringify(record)],
		["other", '{"v":1}'],
	]);
	const store = { getItem: (key) => entries.get(key) ?? null };
	const format = {
		version: 2,
		fingerprint: "area",
		valid: (value) => Array.isArray(value.ids),
	};

	assert.deepEqual(readStoredProgress({ store, key: "area", ...format }), {
		state: "current",
		record,
	});
	assert.deepEqual(readStoredProgress({ store, key: "other", ...format }), {
		state: "format",
	});
	assert.deepEqual(readStoredProgress({ store, key: "missing", ...format }), {
		state: "missing",
	});
	assert.equal(
		entries.get("area"),
		'{"v":2,"fingerprint":"area","ids":["one"]}',
	);
});
