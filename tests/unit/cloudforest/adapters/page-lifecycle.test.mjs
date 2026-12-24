// cancels the timer on the same view that issued the handle.
import assert from "node:assert/strict";
import { it } from "node:test";
import {
	schedulePageTask,
	cancelPageTask,
} from "../../../../src/cloudforest/adapters/page-lifecycle.mjs";

it("cancels the timer on the same view that issued the handle", () => {
	const calls = [];
	const task = () => undefined;
	const view = {
		setTimeout: (callback, delay) => {
			calls.push([callback, delay]);
			return 31;
		},
		clearTimeout: (handle) => calls.push([handle]),
	};
	cancelPageTask(schedulePageTask(task, 3000, view), view);
	assert.deepEqual(calls, [[task, 3000], [31]]);
});
