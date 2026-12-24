// returns the browser animation started with the supplied timing.
import assert from "node:assert/strict";
import { it } from "node:test";
import { startElementAnimation } from "../../../../../../src/cloudforest/features/table/views/element-motion.mjs";

it("returns the browser animation started with the supplied timing", () => {
	const motion = {},
		calls = [];
	const frames = [{ opacity: 0 }, { opacity: 1 }];
	const timing = { duration: 600, fill: "forwards" };
	const element = {
		animate: (...args) => {
			calls.push(args);
			return motion;
		},
	};
	assert.equal(startElementAnimation(element, frames, timing), motion);
	assert.deepEqual(calls, [[frames, timing]]);
});
