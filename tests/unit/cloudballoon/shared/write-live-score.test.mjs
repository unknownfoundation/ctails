import assert from "node:assert/strict";
import test from "node:test";
import { writeLiveScore } from "../../../../src/cloudballoon/shared/write-live-score.mjs";

test("the live score writes the current right count with the live word mark", () => {
	const target = {};
	const calls = [];
	writeLiveScore(target, 3, (...args) => calls.push(args));
	assert.deepEqual(calls, [[target, "question.right", { n: 3 }]]);
});
