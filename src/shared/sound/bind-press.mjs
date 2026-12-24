// Opening an external link or selecting text has no in-page action to announce.
import { SOUND_SWITCH } from "./sound-preference.mjs";
import { isInSiteBar } from "../navigation/bind-site-bar.mjs";

const CONTROL =
	'button, summary, [role="button"], [role="tab"], [role="switch"], input[type="checkbox"], input[type="radio"], select, a[href^="#"], [data-press]';

export const hasControlSelection = (control) => {
	const selection = window.getSelection();
	return Boolean(
		String(selection).length && control.contains(selection.anchorNode),
	);
};

export const bindPress = (
	sound,
	{ select = CONTROL, cue = sound.press } = {},
) => {
	const { applySoundPreference, isOn } = sound;

	document.addEventListener(
		"click",
		(event) => {
			const target = event.target instanceof Element ? event.target : null;

			if (!target) return;
			if (target.closest(SOUND_SWITCH)) {
				applySoundPreference(!isOn());
				cue();

				return;
			}

			const control = target.closest(select);

			if (
				!control ||
				isInSiteBar(control) ||
				control.target === "_blank" ||
				control.disabled ||
				control.getAttribute("aria-disabled") === "true"
			)
				return;

			if (event.detail > 0 && hasControlSelection(control)) return; // a selection, not a press
			cue(control);
		},
		true,
	);
};
