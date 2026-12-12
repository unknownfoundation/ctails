// A manual replay is separate from the automatic peck: the first two hits peck, then the heron flies.
import { HERO_HERON, play } from "../../../adapters/register-page.mjs";

const MANUAL_PECK_LIMIT = 2;

let heroHeron;

let manualPecks = 0;

export function tryReplayHeron(event) {
	const bounds = heroHeron.getBoundingClientRect();
	const isHere = !heroHeron.classList.contains("is-off");
	if (
		!(
			isHere &&
			event.clientX >= bounds.left &&
			event.clientX <= bounds.right &&
			event.clientY >= bounds.top &&
			event.clientY <= bounds.bottom
		)
	)
		return false;
	if (manualPecks < MANUAL_PECK_LIMIT) {
		manualPecks += 1;
		play(heroHeron, "is-peck");
	} else {
		heroHeron.classList.remove("is-peck");
		heroHeron.classList.add("is-off");
	}
	return true;
}

let footHeron;

export function bindHeronReplay() {
	heroHeron = document.querySelector(HERO_HERON);
	heroHeron.addEventListener("animationend", (event) => {
		if (event.animationName === "fly-up") heroHeron.classList.add("is-gone");
	});
	footHeron = document.querySelector(".close-heron");
	footHeron.addEventListener("click", () => footHeron.classList.add("is-off"));
	footHeron.addEventListener("animationend", (e) => {
		if (e.animationName === "fly-off") footHeron.classList.add("is-gone");
	});
}
