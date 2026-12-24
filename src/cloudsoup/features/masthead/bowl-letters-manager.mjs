// Schedule the opening motion and accept a press only when the bowl can show letters.
import { clearBowlLetters } from "./views/bowl-letters-view.mjs";

export const bindBowlLetters = (
	{
		logo,
		readNames,
		readWidth,
		readBounds,
		hasLetters,
		onPress,
		onLettersEnd,
		readDelayMilliseconds,
		schedule,
	},
	paint,
) => {
	if (!(logo && readNames())) return;
	const showBowlLetters = () => {
		if (!readWidth() || hasLetters()) return;
		const letters = paint({
			names: readNames().split(" "),
			bounds: readBounds(),
		});
		onLettersEnd(letters, () => clearBowlLetters(letters));
	};
	onPress(showBowlLetters);
	schedule(showBowlLetters, readDelayMilliseconds());
};
