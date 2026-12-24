// keeps the same checkpoint identity across presentation changes.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	isCheckpointRecord,
	isSamePosition,
} from "../../../../src/cloudforest/engine/checkpoint-version.mjs";

it("keeps the same checkpoint identity across presentation changes", () => {
	const checkpoint = {
		game: "collect",
		v: 18,
		tableId: "a",
		revision: 7,
		phase: "ready",
		seats: [],
		areas: [],
		answerMs: 30000,
	};
	assert.equal(isCheckpointRecord(checkpoint), true);
	assert.equal(isCheckpointRecord({ ...checkpoint, v: 17 }), false);
	assert.equal(
		isSamePosition(checkpoint, { ...checkpoint, phase: "question" }),
		true,
	);
	assert.equal(
		isSamePosition(checkpoint, { ...checkpoint, revision: 8 }),
		false,
	);
	assert.equal(isSamePosition(checkpoint, null), false);
});

describe("Browser stores at a Forest table", () => {
	it("F06 an absent checkpoint differs from a saved position in either order", () => {
		const table = { game: "flash", tableId: "x", revision: 0 };
		assert.equal(isSamePosition(null, null), true);
		for (const [first, second] of [
			[table, null],
			[null, table],
		]) {
			let matched;
			assert.doesNotThrow(() => {
				matched = isSamePosition(first, second);
			});
			assert.equal(matched, false);
		}
	});
});
