// Covers freeze active motion.

import { startMotionAnimation } from "../../../../shared/motion/motion.mjs";
import { readMilliseconds, readToken } from "../../../adapters/token-reads.mjs";
import { isMotionBusy, startTrackedMotion } from "./table-motion.mjs";

export const startAnimation = ({
	element,
	frames,
	durationToken,
	easingToken,
}) => {
	const timing = {
		duration: readMilliseconds(durationToken),
		easing: readToken(easingToken),
	};
	return (
		isMotionBusy
			? startTrackedMotion(element, frames, timing)
			: startMotionAnimation({ element, frames, timing })
	).finished.catch(() => undefined);
};
