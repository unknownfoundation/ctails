import assert from "node:assert/strict";
import { it } from "node:test";
import {
	migrateAnsweredIds,
	retainAnsweredIds,
} from "../../../../src/cloudballoon/adapters/answer-history-migration.mjs";

it("retains the first occurrence of each answer and appends only answers that survived the move", () => {
	const available = new Set(["moved", "held"]);
	const retained = retainAnsweredIds(["gone", "held", "held"], available);
	assert.deepEqual(retained, ["held"]);
	assert.deepEqual(
		migrateAnsweredIds(available, retained, ["gone", "moved", "held"], false),
		["held", "moved"],
	);
	assert.equal(migrateAnsweredIds(available, [], ["gone"], false), null);
	assert.deepEqual(migrateAnsweredIds(available, [], [], true), []);
});
