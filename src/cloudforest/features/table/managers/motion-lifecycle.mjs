// Covers freeze active motion.
import { readMilliseconds, readToken } from "../../../adapters/token-reads.mjs";
import { motionBusy, startTrackedMotion } from "./table-motion.mjs";
import { schedulePageTask } from "../../../adapters/page-lifecycle.mjs";
import {
	hasAnimationSupport,
	startElementAnimation,
} from "../views/element-motion.mjs";

export function scheduleMotionTask(fn, at) {
	schedulePageTask(fn, at);
}
export function startAnimation(element, frames, dur, ease) {
	if (!hasAnimationSupport(element)) return Promise.resolve();
	const timing = { duration: readMilliseconds(dur), easing: readToken(ease) };
	return (
		motionBusy
			? startTrackedMotion(element, frames, timing)
			: startElementAnimation(element, frames, timing)
	).finished.catch(() => {});
}
