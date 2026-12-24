// keeps the same checkpoint identity across presentation changes.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	isSnapshotRecord,
	samePosition,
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
	assert.equal(isSnapshotRecord(checkpoint), true);
	assert.equal(isSnapshotRecord({ ...checkpoint, v: 17 }), false);
	assert.equal(
		samePosition(checkpoint, { ...checkpoint, phase: "question" }),
		true,
	);
	assert.equal(samePosition(checkpoint, { ...checkpoint, revision: 8 }), false);
	assert.equal(samePosition(checkpoint, null), false);
});

describe("Browser stores at a Forest table", () => {
	it("F06 an absent checkpoint differs from a saved position in either order", () => {
		const table = { game: "flash", tableId: "x", revision: 0 };
		assert.equal(samePosition(null, null), true);
		for (const [first, second] of [
			[table, null],
			[null, table],
		]) {
			let matched;
			assert.doesNotThrow(() => {
				matched = samePosition(first, second);
			});
			assert.equal(matched, false);
		}
	});
});
