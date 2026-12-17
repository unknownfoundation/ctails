import assert from "node:assert/strict";
import { it } from "node:test";
import { resolveStoredProgressRecord } from "../../../../src/shared/adapters/resolve-stored-progress-record.mjs";

const policy = {
	version: 1,
	fingerprint: "cards",
	valid: (record) => record.progress === 1,
};

it("declares a stored JSON array corrupt", () => {
	assert.deepEqual(resolveStoredProgressRecord("[1]", policy), {
		state: "corrupt",
	});
});

it("declares a current-format record without a required fingerprint corrupt", () => {
	assert.deepEqual(
		resolveStoredProgressRecord('{"v":1,"progress":1}', policy),
		{ state: "corrupt" },
	);
});
