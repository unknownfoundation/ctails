// The family sound switch carries the visitor’s preference between sites.
import { CHOICE } from "../consts/quiz-selectors.mjs";
import { readQuizElement, sound } from "../../../adapters/core.mjs";
import { isInSiteBar } from "../../../../shared/navigation/bind-site-bar.mjs";
import { readSiteSoundSwitch } from "../../../../shared/sound/sound-preference.mjs";
const CONTROL_SELECTOR =
	'button, summary, input[type="radio"], a.action-button';

export function bindQuizPressSound() {
	readSiteSoundSwitch(readQuizElement).addEventListener("click", () =>
		sound.applySoundPreference(!sound.isOn()),
	);
	document.addEventListener(
		"click",
		(event) => {
			const control = event.target.closest(CONTROL_SELECTOR);
			if (
				!control ||
				isInSiteBar(control) ||
				control.target === "_blank" ||
				control.getAttribute("aria-disabled") === "true"
			)
				return;
			const selection = getSelection();
			if (
				event.detail > 0 &&
				String(selection).length &&
				control.contains(selection.anchorNode)
			)
				return; // a selection, not a press
			sound.play(control.matches(`.quiz-row, ${CHOICE}`) ? "choose" : "soft");
		},
		true,
	);
}
