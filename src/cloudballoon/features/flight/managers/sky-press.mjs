// The home panel can cover the sky with its empty space. Use the drawings' bounds there while leaving controls
// and the masthead to their own listeners. The score aerostat is drawn over the sun where they meet.
import { readQuizElement, world } from "../../../adapters/page-elements.mjs";
import { sound } from "../../../adapters/sound-cues.mjs";
import { buildBurner } from "./burner.mjs";
import { isSunMoving, replaySummitRays, showSunRays } from "./score-flight.mjs";

let skyAerostat;

let skySun;

let startBurn;

const SKY_PRESS_EXCLUSIONS =
	'a, button, input, select, textarea, label, summary, [role="button"], dialog, .masthead-large .masthead-logo';

const findSkyPress = (event) => {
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
};

export const bindSkyPress = (resolveReportFlightScreen) => {
	skyAerostat = readQuizElement(".flyer .aerostat");
	skySun = readQuizElement(".sun");
	startBurn = buildBurner(skyAerostat, {
		sound,
	});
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
			startBurn(skyAerostat.getBoundingClientRect().height);
			return;
		}
		if (isSunMoving()) return;
		const screen = resolveReportFlightScreen();
		if (screen === "summit") {
			replaySummitRays();
		} else if (screen !== "end") {
			showSunRays();
		}
	});
};
