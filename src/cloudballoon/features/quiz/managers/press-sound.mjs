// The family sound switch carries the visitor’s preference between sites.
import { $, sound } from "../../../adapters/core.mjs";
const FAMILY_BAR = ".fam";
const CONTROL_SELECTOR =
	'button, summary, input[type="radio"], a.action-button';

export function bindQuizPressSound() {
	$(".fam-sound").addEventListener("click", () => sound.set(!sound.isOn()));
	document.addEventListener(
		"click",
		(event) => {
			const control = event.target.closest(CONTROL_SELECTOR);
			if (
				!control ||
				control.closest(FAMILY_BAR) ||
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
			sound.play(control.matches(".qz, .choice") ? "choose" : "soft");
		},
		true,
	);
}
