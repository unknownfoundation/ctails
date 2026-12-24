import assert from "node:assert/strict";
import { it } from "node:test";
import { buildFrozenRecord } from "../../../../src/cloudforest/engine/frozen-record.mjs";

it("keeps an owned record's identity and freezes all nested collections", () => {
	const value = { rows: [{ id: "card" }] };
	assert.equal(buildFrozenRecord(value), value);
	assert.ok(Object.isFrozen(value));
	assert.ok(Object.isFrozen(value.rows));
	assert.ok(Object.isFrozen(value.rows[0]));
	assert.throws(() => value.rows.push({ id: "other" }), TypeError);
});
