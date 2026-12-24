import assert from "node:assert/strict";
import test from "node:test";
import {
	countDaysUntilPeriod,
	resolveUrgency,
} from "../../../../../../src/cloudsunset/features/register/engine/urgency.mjs";

test("changes urgency only at the two inclusive boundaries and on the deadline", () => {
	assert.deepEqual(
		[-1, 0, 1, 4, 5, 9, 10].map((left) => resolveUrgency(left, 4, 9)),
		["set", "set", "near", "near", "mid", "mid", "far"],
	);
});

test("keeps the first qualifying period one day away until it ends", () => {
	assert.deepEqual(
		[0, 3, 7].map((day) => countDaysUntilPeriod(day, 4, 7, true)),
		[1, 1, 0],
	);
});

test("keeps a later period at its first day or tomorrow", () => {
	assert.deepEqual(
		[2, 4, 6, 7].map((day) => countDaysUntilPeriod(day, 4, 7, false)),
		[2, 1, 1, 0],
	);
});
