// The bowl's letters appear once on opening and again when pressed at rest.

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
	if (!logo || !readNames()) return;
	function raiseBowlLetters() {
		if (!readWidth() || hasLetters()) return;
		paint({
			names: readNames().split(" "),
			bounds: readBounds(),
		});
	}
	onPress(raiseBowlLetters);
	const logoStart = delay();
	schedule(
		raiseBowlLetters,
		parseFloat(logoStart) *
			(logoStart.endsWith("ms") ? 1 : MILLISECONDS_PER_SECOND),
	);
}
