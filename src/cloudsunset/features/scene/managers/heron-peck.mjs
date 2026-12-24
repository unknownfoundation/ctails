import { PECK_DELAY_MS } from "../config/scene-motion.mjs";
// The natural peck starts ten seconds after the page opens. An addressed peck waits for sight.

export function bindHeronPeck({ forced, awake, schedule, play, stop }) {
	let isDue = forced;
	let hasPlayed = false;

	function startDuePeck() {
		if (!isDue || hasPlayed || (!forced && !awake())) return;
		hasPlayed = true;
		play();
	}

	if (!forced)
		schedule(() => {
			isDue = true;
			startDuePeck();
		}, PECK_DELAY_MS);

	return (isVisible) => {
		if (isVisible) startDuePeck();
		else if (hasPlayed) stop();
	};
}
