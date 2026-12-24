// A press replays the sun, masthead logo or visible group drawing without changing register counts.
import {
	SUN_DISC,
	root,
	play,
	SEC_DRAWING,
} from "../../../adapters/register-page.mjs";
import { tryReplayHeron } from "./heron-replay.mjs";

let logo;

let small;

let stage;

let replayDisc;

export function bindDrawingReplay() {
	logo = document.querySelector(".masthead-large .masthead-logo");
	small = logo?.querySelector(".mh-sun");
	stage = document.querySelector(".sky-stage");
	replayDisc = document.querySelector(SUN_DISC);
	stage.addEventListener("click", (e) => {
		if (tryReplayHeron(e)) return;
		const r = replayDisc.getBoundingClientRect(),
			dx = e.clientX - (r.left + r.width / 2),
			dy = e.clientY - (r.top + r.height / 2);
		if (
			dx * dx + dy * dy > (r.width / 2) ** 2 ||
			!root.classList.contains("is-entered")
		)
			return;
		play(replayDisc, "is-again");
	});
	replayDisc.addEventListener("animationend", () =>
		replayDisc.classList.remove("is-again"),
	);
	if (small) {
		logo.addEventListener("click", () => {
			// as on the family's other logos, a press while the sun still sinks starts nothing
			if (
				!root.classList.contains("is-entered") ||
				logo.classList.contains("is-again")
			)
				return;
			logo.classList.add("is-again");
		});
		small.addEventListener("animationend", () =>
			logo.classList.remove("is-again"),
		);
	}
	if ("IntersectionObserver" in window) {
		for (const s of document.querySelectorAll(SEC_DRAWING))
			s.addEventListener("click", () => play(s, "is-play"));
	}
}
