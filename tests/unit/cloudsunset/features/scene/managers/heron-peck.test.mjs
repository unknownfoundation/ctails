// The clock and visibility decide when the natural and deliberate pecks can play.
import { PECK_DELAY_MS } from "../../../../../../src/cloudsunset/features/scene/config/scene-motion.mjs";
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { bindHeronPeck } from "../../../../../../src/cloudsunset/features/scene/managers/heron-peck.mjs";

const BEFORE_WINDOW = 7_999;
const LAST_ALLOWED = 12_000;

function scene(options = {}) {
	let now = 0;
	const timers = [];
	const starts = [];
	const stops = [];
	const visible = bindHeronPeck({
		forced: false,
		awake: () => true,
		schedule: (play, delay) => timers.push({ play, at: now + delay }),
		play: () => starts.push(now),
		stop: () => stops.push(now),
		...options,
	});
	assert.equal(typeof visible, "function");
	function advanceTo(time) {
		for (const timer of timers.splice(0).filter((pendingTimer) => {
			if (pendingTimer.at <= time) return true;
			timers.push(pendingTimer);
			return false;
		})) {
			now = timer.at;
			timer.play();
		}
		now = time;
	}
	return { visible, advanceTo, starts, stops };
}

describe("observeHeronPeck", () => {
	it("the natural peck starts 8 to 12 seconds after opening while the heron is in view", () => {
		const heron = scene();
		heron.visible(true);
		heron.advanceTo(BEFORE_WINDOW);
		assert.deepEqual(heron.starts, []);
		heron.advanceTo(LAST_ALLOWED);
		assert.deepEqual(heron.starts, [10_000]);
		heron.visible(true);
		assert.equal(heron.starts.length, 1);
	});

	it("a natural peck that comes due below the fold plays when the heron next comes into view", () => {
		const heron = scene();
		heron.visible(false);
		heron.advanceTo(LAST_ALLOWED);
		assert.deepEqual(heron.starts, []);
		heron.visible(true);
		assert.deepEqual(heron.starts, [LAST_ALLOWED]);
	});

	it("asking again with no new sight uses the sight the heron last had", () => {
		let awake = false;
		const heron = scene({ awake: () => awake });
		heron.advanceTo(LAST_ALLOWED);
		heron.visible(true);
		assert.deepEqual(heron.starts, []);
		awake = true;
		heron.visible();
		assert.deepEqual(heron.starts, [LAST_ALLOWED]);
	});

	it("leaving the scene interrupts a playing peck, and returning does not replay it", () => {
		const heron = scene();
		heron.visible(true);
		heron.advanceTo(LAST_ALLOWED);
		heron.visible(false);
		heron.visible(true);
		assert.equal(heron.starts.length, 1);
		assert.deepEqual(heron.stops, [LAST_ALLOWED]);
	});

	it("the requested peck plays on first sight and plays only once", () => {
		const heron = scene({
			forced: true,
			awake: () => false,
			schedule: () =>
				assert.fail("the requested peck schedules a natural peck"),
		});
		heron.visible(false);
		assert.deepEqual(heron.starts, []);
		heron.visible(true);
		assert.deepEqual(heron.starts, [0]);
		heron.visible(false);
		heron.visible(true);
		assert.deepEqual(heron.starts, [0]);
	});

	it("a sleeping heron holds its natural peck until it is seen awake", () => {
		let awake = false;
		const heron = scene({ awake: () => awake });
		heron.visible(true);
		heron.advanceTo(LAST_ALLOWED);
		assert.deepEqual(heron.starts, []);
		heron.visible(false);
		awake = true;
		heron.visible(true);
		assert.deepEqual(heron.starts, [LAST_ALLOWED]);
	});
});

it("the natural peck retains its ten-second delay", () => {
	assert.equal(PECK_DELAY_MS, 10_000);
});
