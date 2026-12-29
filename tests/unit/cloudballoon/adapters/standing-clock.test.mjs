import assert from "node:assert/strict";
import { it } from "node:test";
import { buildStandingClock } from "../../../../src/cloudballoon/adapters/standing-clock.mjs";

const SHOWN_AT = 100;

const TICK_MS = 1000;

const runningClockOf = () => {
	const clock = {
		now: SHOWN_AT,
		scheduled: [],
		cleared: [],
		read: () => clock.now,
		schedule(...request) {
			clock.scheduled.push(request);
			return clock.scheduled.length;
		},
		clear: (interval) => clock.cleared.push(interval),
	};
	return clock;
};

const tick = () => undefined;

it("stands at the instant it was built and schedules nothing before its start", () => {
	const running = runningClockOf();
	const standing = buildStandingClock(running);
	standing.schedule(tick, TICK_MS);
	running.now = SHOWN_AT + TICK_MS;

	assert.equal(standing.read(), SHOWN_AT);
	standing.scheduleStart();
	assert.deepEqual(running.scheduled, []);
});

it("runs on from that instant after the first reading that follows the scheduled start, with the withheld interval", () => {
	const running = runningClockOf();
	const standing = buildStandingClock(running);
	standing.schedule(tick, TICK_MS);
	standing.scheduleStart();
	running.now = SHOWN_AT + TICK_MS;

	assert.equal(standing.read(), SHOWN_AT);
	assert.deepEqual(running.scheduled, [[tick, TICK_MS]]);
	running.now += TICK_MS;
	assert.equal(standing.read(), SHOWN_AT + TICK_MS);

	standing.clear();
	assert.deepEqual(running.cleared, [1]);
});

it("forgets a withheld interval that is cleared while the clock stands", () => {
	const running = runningClockOf();
	const standing = buildStandingClock(running);
	standing.schedule(tick, TICK_MS);
	standing.clear();
	standing.scheduleStart();
	standing.read();

	assert.deepEqual(running.scheduled, []);
});
