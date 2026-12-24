import assert from "node:assert/strict";
import { it } from "node:test";
import { applyRecordFreeze } from "../../../../../../src/cloudballoon/features/quiz/engine/apply-record-freeze.mjs";

it("returns the same record and freezes every nested object and array", () => {
	const value = { names: [{ name: "Storage" }], blank: null };
	assert.equal(applyRecordFreeze(value), value);
	assert.throws(() => value.names.push({}), TypeError);
	assert.throws(() => {
		value.names[0].name = "Compute";
	}, TypeError);
	assert.equal(applyRecordFreeze("Storage"), "Storage");
	assert.equal(applyRecordFreeze(null), null);
});
