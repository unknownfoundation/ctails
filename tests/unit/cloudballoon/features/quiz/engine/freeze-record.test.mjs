import assert from "node:assert/strict";
import { it } from "node:test";
import { freezeRecord } from "../../../../../../src/cloudballoon/features/quiz/engine/freeze-record.mjs";

it("returns the same record and freezes every nested object and array", () => {
	const value = { names: [{ name: "Storage" }], blank: null };
	assert.equal(freezeRecord(value), value);
	assert.throws(() => value.names.push({}), TypeError);
	assert.throws(() => {
		value.names[0].name = "Compute";
	}, TypeError);
	assert.equal(freezeRecord("Storage"), "Storage");
	assert.equal(freezeRecord(null), null);
});
