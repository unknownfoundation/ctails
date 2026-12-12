// Covers freeze active motion.
import { readMilliseconds, readToken } from "./token-reads.mjs";
import { motionBusy, trackMotion } from "./table-motion.mjs";

export function later(fn, at) {
	window.setTimeout(fn, at);
}
export function animate(el, frames, dur, ease) {
	if (!el.animate) return Promise.resolve();
	const timing = { duration: readMilliseconds(dur), easing: readToken(ease) };
	return (
		motionBusy ? trackMotion(el, frames, timing) : el.animate(frames, timing)
	).finished.catch(() => {});
}
