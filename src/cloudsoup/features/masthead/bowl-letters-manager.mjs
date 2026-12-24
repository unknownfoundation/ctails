// Schedule the opening motion and accept a press only when the bowl can show letters.

import { MILLISECONDS_PER_SECOND } from "../../../shared/consts/time.mjs";
export function bindBowlLetters(
	{
		logo,
		readNames,
		readWidth,
		readBounds,
		hasLetters,
		onPress,
		delay,
		schedule,
	},
	paint,
) {
	if (!(logo && readNames())) return;
	function showBowlLetters() {
		if (!readWidth() || hasLetters()) return;
		paint({
			names: readNames().split(" "),
			bounds: readBounds(),
		});
	}
	onPress(showBowlLetters);
	const logoStart = delay();
	schedule(
		showBowlLetters,
		parseFloat(logoStart) *
			(logoStart.endsWith("ms") ? 1 : MILLISECONDS_PER_SECOND),
	);
}
