import assert from "node:assert/strict";
import { it } from "node:test";
import {
	isTabHidden,
	readMonotonicTime,
	scheduleFrame,
	scheduleClockInterval,
	clearClockInterval,
} from "../../../../src/cloudballoon/adapters/browser-time.mjs";
import { supplyGlobals } from "../../../fixtures/cloudballoon/browser-values.mjs";

it("reads the supplied platform time and visibility and passes the scheduler's handle through", (test) => {
	const calls = [];
	const callback = () => undefined;
	const handle = {};
	supplyGlobals(test, {
		performance: { now: () => 712.25 },
		document: { hidden: true },
		requestAnimationFrame(fn) {
			calls.push(["frame", fn]);
			return 7;
		},
		setInterval(fn, delay) {
			calls.push(["interval", fn, delay]);
			return handle;
		},
		clearInterval(interval) {
			calls.push(["clear", interval]);
		},
	});
	assert.equal(readMonotonicTime(), 712.25);
	assert.equal(isTabHidden(), true);
	assert.equal(scheduleFrame(callback), 7);
	assert.equal(scheduleClockInterval(callback, 250), handle);
	clearClockInterval(handle);
	assert.deepEqual(calls, [
		["frame", callback],
		["interval", callback, 250],
		["clear", handle],
	]);
});
