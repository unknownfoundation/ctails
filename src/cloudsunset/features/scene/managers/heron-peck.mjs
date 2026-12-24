// The natural peck starts ten seconds after the page opens. An addressed peck waits for sight.
const PECK_DELAY = 10_000;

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
		}, PECK_DELAY);

	return (isVisible) => {
		if (isVisible) startDuePeck();
		else if (hasPlayed) stop();
	};
}
