// assigns the same second-place beat to a shared podium group.
import assert from "node:assert/strict";
import { it } from "node:test";
import {
	calculateEndAwardTiming,
	selectAwardBeat,
} from "../../../../../../src/cloudforest/features/ending/managers/award-timing.mjs";

it("assigns the same second-place beat to a shared podium group", () => {
	const timing = calculateEndAwardTiming([
		{ place: 1, seats: ["p1"] },
		{ place: 2, seats: ["p2", "p3"] },
		{ place: 4, seats: ["p4"] },
	]);
	assert.deepEqual(timing, [0, 9, 19, 36, 48]);
	assert.deepEqual(selectAwardBeat(timing, 1), { at: 9, length: 10 });
});
