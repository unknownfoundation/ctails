// Interface controls share a soft press. Games and quizzes supply their own choice sounds.
// Opening an external link or selecting text has no in-page action to announce.
import { SWITCH } from "./sound/sound-preference.mjs";

const PRESS = "press";
const CONTROL =
	'button, summary, [role="button"], [role="tab"], [role="switch"], input[type="checkbox"], input[type="radio"], select, a[href^="#"], [data-press]';

export function bindPress(sound) {
	const { play, set, isOn } = sound;
	const press = () => play(PRESS);

	document.addEventListener(
		"click",
		(e) => {
			const t = e.target instanceof Element ? e.target : null;
			if (!t) return;
			if (t.closest(SWITCH)) {
				set(!isOn());
				press();
				return;
			}
			const c = t.closest(CONTROL);
			if (
				!c ||
				c.closest(".fam") ||
				c.target === "_blank" ||
				c.disabled ||
				c.getAttribute("aria-disabled") === "true"
			)
				return;
			const sel = window.getSelection ? window.getSelection() : null;
			if (
				e.detail > 0 &&
				sel &&
				String(sel).length &&
				c.contains(sel.anchorNode)
			)
				return; // a selection, not a press
			press();
		},
		true,
	);

	sound.press = press;
}
