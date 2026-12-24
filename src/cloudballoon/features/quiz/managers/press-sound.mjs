import { bindPress } from "../../../../shared/sound/bind-press.mjs";
import { CHOICE, QUIZ_ROW_CLASS } from "../consts/quiz-selectors.mjs";
import { sound } from "../../../adapters/sound-cues.mjs";

const CONTROL_SELECTOR =
	'button, summary, input[type="radio"], a.action-button';

export const bindQuizPressSound = () => {
	bindPress(sound, {
		select: CONTROL_SELECTOR,
		cue: (control) => {
			if (control)
				sound.play(
					control.matches(`.${QUIZ_ROW_CLASS}, ${CHOICE}`) ? "choose" : "soft",
				);
		},
	});
};
