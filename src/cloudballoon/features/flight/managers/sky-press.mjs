// The home panel can cover the sky with its empty space. Use the drawings' bounds there while leaving controls
// and the masthead to their own listeners. The score aerostat is drawn over the sun where they meet.
import {
	$,
	css,
	readDurationMs,
	sound,
	world,
} from "../../../adapters/core.mjs";
import { prepareBurner } from "./burner.mjs";
import { rays } from "./score-flight.mjs";
let skyAerostat;
let skySun;
let burn;
const SKY_PRESS_EXCLUSIONS =
	'a, button, input, select, textarea, label, summary, [role="button"], dialog, .masthead-large .masthead-logo';
function findSkyPress(event) {
	if (event.target.closest(SKY_PRESS_EXCLUSIONS)) return null;
	const { clientX, clientY } = event;
	const aerostat = skyAerostat.getBoundingClientRect();
	if (
		clientX >= aerostat.left &&
		clientX <= aerostat.right &&
		clientY >= aerostat.top &&
		clientY <= aerostat.bottom
	) {
		return skyAerostat;
	}
	const { left, top, width, height } = skySun.getBoundingClientRect();
	const radius = width / 2;
	return Math.hypot(clientX - left - radius, clientY - top - height / 2) <=
		radius
		? skySun
		: null;
}

export function bindSkyPress() {
	skyAerostat = $(".flyer .aero");
	skySun = $(".sun");
	burn = prepareBurner(skyAerostat, { css, readDurationMs, sound });
	world.addEventListener("pointermove", (event) =>
		world.toggleAttribute("data-sky-pointer", Boolean(findSkyPress(event))),
	);
	world.addEventListener("pointerleave", () =>
		world.removeAttribute("data-sky-pointer"),
	);
	document.addEventListener("click", (event) => {
		const drawing = findSkyPress(event);
		if (!drawing) return;
		if (drawing === skyAerostat) {
			burn(skyAerostat.getBoundingClientRect().height);
			return;
		}
		if (
			world.classList.contains("sun-right") ||
			world.classList.contains("sun-wrong")
		)
			return;
		if (world.dataset.state === "summit") {
			const turns = rays
				.getAnimations()
				.find((animation) => animation.animationName === "rays-round");
			if (turns?.playState === "finished") turns.play();
		} else if (world.dataset.state !== "end") {
			world.classList.add("sun-right");
		}
	});
}
