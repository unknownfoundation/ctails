import { formatTimerClock } from "../../../../../../src/cloudballoon/features/quiz/engine/answer-clock.mjs";
import assert from "node:assert/strict";
import { it } from "node:test";
import { paintTimerBar } from "../../../../../../src/cloudballoon/features/quiz/views/timer-bar.mjs";

it("draws the supplied clock digits and keeps a paused fractional bar stationary", () => {
	assert.equal(
		formatTimerClock(
			65,
			(_key, { minutes, seconds }) => `${minutes}:${seconds}`,
		),
		"1:05",
	);
	const values = [];
	const timer = { style: { setProperty: (...entry) => values.push(entry) } };
	paintTimerBar(timer, { left: 0.125, duration: 7500, isRunning: false });
	assert.deepEqual(values, [
		["--run", 0],
		["--left", 0.125],
	]);
});
