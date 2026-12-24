// Covers freeze active motion.
import { readMilliseconds, readToken } from "../../../adapters/token-reads.mjs";
import { motionBusy, trackMotion } from "./table-motion.mjs";
import { schedulePageTask } from "../../../adapters/page-lifecycle.mjs";
import { canAnimate, animateElement } from "../views/element-motion.mjs";

export function later(fn, at) {
	schedulePageTask(fn, at);
}
export function animate(el, frames, dur, ease) {
	if (!canAnimate(el)) return Promise.resolve();
	const timing = { duration: readMilliseconds(dur), easing: readToken(ease) };
	return (
		motionBusy
			? trackMotion(el, frames, timing)
			: animateElement(el, frames, timing)
	).finished.catch(() => {});
}
