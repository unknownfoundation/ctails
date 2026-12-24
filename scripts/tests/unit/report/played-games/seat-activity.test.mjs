import assert from "node:assert/strict";
import { it } from "node:test";
import {
	createSeatActivity,
	summarizeSeatActivity,
} from "../../../../report/played-games/seat-activity.mjs";

it("counts completed turns and retains the greatest hand size across games", () => {
	const initial = {
		seats: [{ id: "one" }],
		lastCard: {},
		turnSeat: "one",
		zones: { "hand:one": ["a", "b"] },
		seatTimes: { one: 100 },
	};
	const exercise = (count) => {
		const activity = createSeatActivity(initial, new Map());
		activity.entry(initial, []);
		activity.advance(initial, [{ type: "drew", seat: "one", count }], {
			actor: "one",
			completed: true,
			returned: false,
		});
		return activity.finish(initial);
	};
	const first = exercise(5);
	const second = exercise(3);
	assert.equal(first.counts["largestHand/one"], 5);
	assert.equal(second.counts["largestHand/one"], 3);
	const summary = summarizeSeatActivity([
		{ gameIndex: 0, activity: first },
		{ gameIndex: 1, activity: second },
	]);
	assert.equal(summary["largestHand/one"], 5);
	assert.deepEqual(summary.turns, { one: 2 });
	assert.deepEqual(summary.seatMs, { one: 200 });
});
