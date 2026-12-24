// An addressed peck waits for sight. The natural peck, once due, waits for sight and for an awake heron.
import { PECK_DELAY_MS } from "../config/scene-motion.mjs";

export const buildHeronPeckVisibilityUpdate = ({
	forced,
	awake,
	schedule,
	play,
	stop,
}) => {
	let isDue = forced;
	let hasPlayed = false;
	let isInView = false;

	const startDuePeck = () => {
		if (!isDue || hasPlayed || !isInView || !(forced || awake())) return;
		hasPlayed = true;
		play();
	};

	if (!forced)
		schedule(() => {
			isDue = true;
			startDuePeck();
		}, PECK_DELAY_MS);

	// Called with no argument, it asks again with the sight the heron last had.
	return (isVisible = isInView) => {
		isInView = isVisible;
		if (isInView) startDuePeck();
		else if (hasPlayed) stop();
	};
};
