// uses the hedgehog ball's CSS motion and ignores a different kind of animation.
import assert from "node:assert/strict";
import { it } from "node:test";
import { startCritterAnimation } from "../../../../../../src/cloudforest/features/table/managers/critter-gesture.mjs";

it("uses the hedgehog ball's CSS motion and ignores a different kind of animation", () => {
	class CSSAnimation {}
	const gesture = new CSSAnimation();
	const calls = [];
	const critter = {
		classList: {
			add: (name) => calls.push(name),
			contains: (name) => name === "critter-hedgehog",
		},
	};
	const lookup = (selector) => {
		assert.equal(selector, ".hedgehog-ball");
		return { getAnimations: () => [{}, gesture] };
	};
	assert.equal(startCritterAnimation(critter, lookup, CSSAnimation), gesture);
	assert.deepEqual(calls, ["acting"]);
});
