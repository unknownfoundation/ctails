// routes the motion to the active table's animation clock.
import assert from "node:assert/strict";
import { it } from "node:test";
import "../../../../../../src/cloudforest/features/table/managers/motion-lifecycle.mjs";
import { runForestModules } from "../../../../../support/cloudforest/module-probe.mjs";

it("routes the motion to the active table's animation clock", () => {
	const calls = [];
	const animate = runForestModules({
		paths: ["features/table/managers/motion-lifecycle.mjs"],
		source: "startAnimation",
		sandbox: {
			isMotionBusy: true,
			hasAnimationSupport: () => true,
			readMilliseconds: () => 320,
			readToken: () => "ease-out",
			startTrackedMotion: (element, motionFrames, timing) => {
				calls.push([element, motionFrames, timing]);
				return { finished: Promise.resolve() };
			},
		},
	});
	const face = {},
		frames = [{ opacity: 0 }, { opacity: 1 }];
	return animate({
		element: face,
		frames,
		durationToken: "--duration-3",
		easingToken: "--easing-out",
	}).then(() => {
		assert.deepEqual(
			calls.map(([element, received, timing]) => [
				element,
				received,
				{ ...timing },
			]),
			[[face, frames, { duration: 320, easing: "ease-out" }]],
		);
	});
});
