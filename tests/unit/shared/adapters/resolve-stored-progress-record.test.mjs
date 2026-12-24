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

it("keeps a valid current record and distinguishes a different fingerprint", () => {
	assert.deepEqual(
		resolveStoredProgressRecord(
			'{"v":1,"progress":1,"fingerprint":"cards"}',
			policy,
		),
		{ state: "current", record: { v: 1, progress: 1, fingerprint: "cards" } },
	);
	assert.deepEqual(
		resolveStoredProgressRecord(
			'{"v":1,"progress":1,"fingerprint":"old"}',
			policy,
		),
		{ state: "changed", record: { v: 1, progress: 1, fingerprint: "old" } },
	);
	assert.deepEqual(
		resolveStoredProgressRecord('{"v":1,"progress":1}', {
			...policy,
			fingerprint: undefined,
		}),
		{ state: "current", record: { v: 1, progress: 1 } },
	);
});

it("distinguishes an accepted previous envelope from a corrupt or unsupported version", () => {
	const options = { ...policy, version: 3, previousVersion: 2 };
	assert.deepEqual(
		resolveStoredProgressRecord('{"v":2,"progress":1}', options),
		{
			state: "changed",
			record: { v: 2, progress: 1 },
		},
	);
	assert.deepEqual(
		resolveStoredProgressRecord('{"v":2,"progress":0}', options),
		{ state: "corrupt" },
	);
	assert.deepEqual(
		resolveStoredProgressRecord('{"v":1,"progress":1}', options),
		{ state: "format" },
	);
});

it("returns corrupt for invalid JSON, non-record JSON and refused payloads", () => {
	for (const text of [
		"{",
		"null",
		"1",
		'{"v":1,"progress":1,"fingerprint":8}',
		'{"v":1,"progress":1,"fingerprint":""}',
		'{"v":1,"progress":0,"fingerprint":"cards"}',
	])
		assert.deepEqual(resolveStoredProgressRecord(text, policy), {
			state: "corrupt",
		});
	assert.deepEqual(resolveStoredProgressRecord(null, policy), {
		state: "missing",
	});
});
