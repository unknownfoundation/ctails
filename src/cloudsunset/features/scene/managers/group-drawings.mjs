// Each group's drawing plays its state when it comes into view, and again each time it comes back after it has
// left the window whole; while it stays in sight it plays once and rests (a press plays it again: drawing-replay.mjs).
import { SEC_DRAWING } from "../../../adapters/register-page.mjs";

const IN_VIEW_SHARE = 0.6;

export function bindGroupDrawings() {
	// the share of a drawing in sight that plays it
	if ("IntersectionObserver" in window) {
		const scenes = [...document.querySelectorAll(SEC_DRAWING)];
		for (const s of scenes) s.classList.add("is-armed");
		const seen = new IntersectionObserver(
			(entries) => {
				for (const e of entries) {
					if (e.intersectionRatio >= IN_VIEW_SHARE)
						e.target.classList.add("is-play");
					else if (!e.isIntersecting) e.target.classList.remove("is-play");
				}
			},
			{ threshold: [0, IN_VIEW_SHARE] },
		);
		for (const s of scenes) seen.observe(s);
	}
}
