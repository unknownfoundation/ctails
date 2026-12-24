// uses the hedgehog ball's CSS motion and ignores a different kind of animation.
import assert from "node:assert/strict";
import { it } from "node:test";
import { startCreatureAnimation } from "../../../../../../src/cloudforest/features/table/managers/creature-gesture.mjs";

it("uses the hedgehog ball's CSS motion and ignores a different kind of animation", () => {
	class CSSAnimation {}
	const gesture = new CSSAnimation();
	const calls = [];
	const creature = {
		classList: {
			add: (name) => calls.push(name),
			contains: (name) => name === "creature-hedgehog",
		},
	};
	const lookup = (selector) => {
		assert.equal(selector, ".hedgehog-ball");
		return { getAnimations: () => [{}, gesture] };
	};
	assert.equal(startCreatureAnimation(creature, lookup, CSSAnimation), gesture);
	assert.deepEqual(calls, ["acting"]);
});
