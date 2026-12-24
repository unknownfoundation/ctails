// routes the motion to the active table's animation clock.
import assert from "node:assert/strict";
import { it } from "node:test";
import { startBoardPage } from "../../../../../../src/cloudforest/adapters/board-page.mjs";
import { startAnimation } from "../../../../../../src/cloudforest/features/table/managers/motion-lifecycle.mjs";
import {
	applyTableMotionFreeze,
	startTableMotion,
	startTableMotionState,
	tableMotionDone,
} from "../../../../../../src/cloudforest/features/table/managers/table-motion.mjs";
import { motionElement } from "../../../../../fixtures/cloudforest/motion-element.mjs";

it("routes the motion to the active table's animation clock", async (test) => {
	const table = motionElement();
	const face = motionElement();
	const frames = [{ opacity: 0 }, { opacity: 1 }];
	test.after(() => Reflect.deleteProperty(globalThis, "document"));
	test.after(() => Reflect.deleteProperty(globalThis, "getComputedStyle"));
	globalThis.document = { documentElement: {}, getElementById: () => table };
	globalThis.getComputedStyle = () => ({
		getPropertyValue: (token) =>
			token === "--duration-3" ? "320ms" : "ease-out",
	});
	face.ownerDocument = { defaultView: globalThis };
	startBoardPage({ params: {} });
	startTableMotionState();
	startTableMotion(
		() =>
			startAnimation({
				element: face,
				frames,
				durationToken: "--duration-3",
				easingToken: "--easing-out",
			}),
		assert.fail,
	);
	await Promise.resolve();
	assert.deepEqual(
		face.animations.map(({ frames: received, timing }) => [
			face,
			received,
			timing,
		]),
		[[face, frames, { duration: 320, easing: "ease-out" }]],
	);
	applyTableMotionFreeze(true);
	assert.equal(face.animations[0].playState, "paused");
	applyTableMotionFreeze(false);
	assert.equal(face.animations[0].playState, "running");
	face.animations[0].finish();
	await tableMotionDone;
});
