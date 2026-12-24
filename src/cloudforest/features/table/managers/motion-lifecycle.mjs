// Covers freeze active motion.
import { readMilliseconds, readToken } from "../../../adapters/token-reads.mjs";
import { isMotionBusy, startTrackedMotion } from "./table-motion.mjs";
import { schedulePageTask } from "../../../adapters/page-lifecycle.mjs";
import { hasAnimationSupport } from "../views/element-motion.mjs";
import { startMotionAnimation } from "../../../../shared/motion/motion.mjs";

export function scheduleMotionTask(fn, at) {
	schedulePageTask(fn, at);
}
export function startAnimation({
	element,
	frames,
	durationToken,
	easingToken,
}) {
	if (!hasAnimationSupport(element)) return Promise.resolve();
	const timing = {
		duration: readMilliseconds(durationToken),
		easing: readToken(easingToken),
	};
	return (
		isMotionBusy
			? startTrackedMotion(element, frames, timing)
			: startMotionAnimation({ element, frames, timing })
	).finished.catch(() => undefined);
}
