// Interface controls share a soft press. Games and quizzes supply their own choice sounds.
// Opening an external link or selecting text has no in-page action to announce.
import { SOUND_SWITCH } from "./sound-preference.mjs";

const PRESS = "press";
const CONTROL =
	// biome-ignore lint/security/noSecrets: These are public selectors for controls that can play the press cue.
	'button, summary, [role="button"], [role="tab"], [role="switch"], input[type="checkbox"], input[type="radio"], select, a[href^="#"], [data-press]';

export const bindPress = (sound) => {
	const { play, applySoundPreference, isOn } = sound;
	const startPressSound = () => play(PRESS);

	document.addEventListener(
		"click",
		(event) => {
			const target = event.target instanceof Element ? event.target : null;

			if (!target) return;
			if (target.closest(SOUND_SWITCH)) {
				applySoundPreference(!isOn());
				startPressSound();

				return;
			}

			const control = target.closest(CONTROL);

			if (
				!control ||
				control.closest(".fam") ||
				control.target === "_blank" ||
				control.disabled ||
				control.getAttribute("aria-disabled") === "true"
			)
				return;

			const selection = window.getSelection ? window.getSelection() : null;

			if (
				event.detail > 0 &&
				selection &&
				String(selection).length &&
				control.contains(selection.anchorNode)
			)
				return; // a selection, not a press
			startPressSound();
		},
		true,
	);

	sound.press = startPressSound;
};
