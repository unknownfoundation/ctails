// Each group grows once when it first enters view. The catalogue controls remain available during the entrance.
import { setup, $$, $, table } from "../../../board-page.mjs";
import { readMilliseconds } from "../../table/managers/token-reads.mjs";
import {
	trackMotion,
	trackTableAnimation,
} from "../../table/managers/table-motion.mjs";
import { soundOn, play } from "../../table/managers/sound-cues.mjs";

export function grow() {
	if (!setup) return;
	const groups = $$(".fband, .frow, .forest-side", setup);
	function start(g) {
		g.classList.add("m-grow");
		window.setTimeout(() => {
			g.classList.remove("m-grow");
		}, readMilliseconds("--dur-grow"));
	}
	if (!("IntersectionObserver" in window)) {
		groups.forEach(start);
		return;
	}
	const seen = new IntersectionObserver((entries) => {
		entries.forEach((e) => {
			if (e.isIntersecting) {
				seen.unobserve(e.target);
				start(e.target);
			}
		});
	});
	groups.forEach((g) => {
		seen.observe(g);
	});
}
// with no logo named, the page's opening replays the catalogue's large one
export function twinkle(
	logo = setup && $(".masthead-large .masthead-logo", setup),
) {
	if (!logo) return;
	// as on the family's other logos, a press while the star still plays starts nothing
	if (logo.classList.contains("m-twinkle")) return;
	const star = $(".mh-twinkle", logo);
	logo.classList.add("m-twinkle");
	const animation = star.getAnimations()[0];
	if (!animation) logo.classList.remove("m-twinkle");
	else {
		const idle = () => logo.classList.remove("m-twinkle");
		animation.finished.then(idle, idle);
	}
}
export async function lightUp() {
	table.classList.remove("m-lit");
	table.classList.add("m-light");
	try {
		await trackMotion(table, [], { duration: readMilliseconds("--lit-at") })
			.finished;
		table.classList.add("m-lit");
		if (soundOn) play("lantern");
		const lights = $$(".dark,.rays", table).flatMap((element) =>
			element.getAnimations(),
		);
		await Promise.all(
			lights.map((animation) => trackTableAnimation(animation).finished),
		);
	} finally {
		table.classList.remove("m-light", "m-lit");
	}
}

export function initializeEntrance() {
	// a logo outside a link replays its star on a press (one inside a link leaves the page)
	if (setup)
		$$(".masthead-logo:not(a .masthead-logo)").forEach((logo) => {
			logo.addEventListener("click", () => twinkle(logo));
		});
}
