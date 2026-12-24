// returns a logo without a native animation to its idle class.
import assert from "node:assert/strict";
import { it } from "node:test";
import { startLogoTwinkle } from "../../../../../../src/cloudforest/features/setup/managers/entrance-motion.mjs";

it("returns a logo without a native animation to its idle class", () => {
	const classes = new Set(["masthead-logo"]);
	const logo = {
		classList: {
			add: (name) => classes.add(name),
			remove: (name) => classes.delete(name),
		},
	};
	startLogoTwinkle(logo, () => ({ getAnimations: () => [] }));
	assert.deepEqual([...classes], ["masthead-logo"]);
});
