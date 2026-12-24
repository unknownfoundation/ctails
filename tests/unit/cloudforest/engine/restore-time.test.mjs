import assert from "node:assert/strict";
import { it } from "node:test";
import { restoreTime } from "../../../../src/cloudforest/engine/restore-time.mjs";

it("13 stops a running restored table behind Pause with both clock amounts intact", () => {
	const table = { runningSince: 3620000, activeMs: 19000, answerLeftMs: null };
	restoreTime(table);
	assert.deepEqual(table, {
		runningSince: null,
		activeMs: 19000,
		answerLeftMs: null,
		covers: ["pause"],
		visible: true,
	});
});

it("12 and 38 replaces overlapping covers, clears the deadline and retains delivered signals", () => {
	const table = {
		runningSince: 121003,
		covers: ["away", "pause", "sleep"],
		visible: false,
		answerDeadline: 181003,
		answerLeftMs: 59999,
		signalsSent: [60],
	};
	restoreTime(table);
	assert.deepEqual(table, {
		runningSince: null,
		covers: ["pause"],
		visible: true,
		answerLeftMs: 59999,
		signalsSent: [60],
	});
});
