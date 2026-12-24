import assert from "node:assert/strict";
import { it } from "node:test";
import { runInNewContext } from "node:vm";
import { observeReducedMotion } from "./reduced-motion-observation.mjs";

const animation = (name, frames, iterations = 1) => ({
	animationName: name,
	playState: "running",
	effect: {
		getComputedTiming: () => ({ activeDuration: 8000 }),
		getTiming: () => ({ iterations }),
		getKeyframes: () => frames,
	},
});

const pageWith = (animations) => {
	const read = (observer) =>
		runInNewContext(`(${observer})()`, {
			document: { getAnimations: () => animations },
			requestAnimationFrame: (draw) => draw(),
		});
	return {
		evaluate: read,
		waitForFunction: (observer) => {
			assert.ok(read(observer), "the motion did not settle");
		},
	};
};

it("a finite owl speech hold and fade may still run when moving motion has settled", async () => {
	const speech = animation("speech", [
		{ opacity: 1 },
		{ opacity: 1, offset: 0.9 },
		{ opacity: 0 },
	]);
	const result = await observeReducedMotion(pageWith([speech]));
	assert.equal(result.before.length, 0);
	assert.equal(result.after.length, 0);
	assert.equal(speech.playState, "running");
});

it("moving and looping effects stay visible to the reduced motion observation", async () => {
	const movement = animation("move", [
		{ transform: "none" },
		{ transform: "translateX(10px)" },
	]);
	const loop = animation("pulse", [{ opacity: 1 }, { opacity: 0 }], Infinity);
	const result = await observeReducedMotion(pageWith([movement, loop]));
	assert.deepEqual(Array.from(result.before), ["move", "pulse"]);
	assert.deepEqual(Array.from(result.after), ["move", "pulse"]);
});
