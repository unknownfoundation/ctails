// Score changes drive the same scene in questions, verdicts and reports.
import { writeLiveScore } from "../../../shared/write-live-score.mjs";
import { readQuizElement, writeWord, world } from "../../../adapters/core.mjs";
let sunMotion = null;

export function showLanding() {
	world.classList.remove("landing");
	world.getBoundingClientRect();
	world.classList.add("landing");
}
export function showSunVerdict(isRight) {
	world.classList.remove("sun-right", "sun-wrong");
	world.getBoundingClientRect();
	showSunMotion(isRight ? "sun-right" : "sun-wrong");
}
export function showSunRays() {
	showSunMotion("sun-right");
}
export const isSunMoving = () => sunMotion !== null;

function showSunMotion(motion) {
	sunMotion = motion;
	world.classList.add(motion);
}
function stopSunMotion(motion) {
	if (sunMotion === motion) sunMotion = null;
	world.classList.remove(motion);
}
export function showFlightScore({ height, steps, right }) {
	world.style.setProperty("--balloon-height", height);
	world.style.setProperty("--steps", steps);
	writeLiveScore(readQuizElement(".flag-number"), right, writeWord);
}
export function showInitialScore() {
	sunMotion = null;
	world.style.setProperty("--balloon-height", 0);
	world.classList.remove("ending", "landing", "sun-right", "sun-wrong");
}
export function startEnding() {
	world.classList.add("ending");
}
export function stopEnding() {
	world.classList.remove("ending");
}
export let rays;
export function bindScoreFlightEndings() {
	rays = readQuizElement(".rays");
	rays.addEventListener("animationend", () => stopSunMotion("sun-right"));
	readQuizElement(".pass").addEventListener("animationend", () =>
		stopSunMotion("sun-wrong"),
	);
	readQuizElement(".flag-cloth").addEventListener("animationend", () =>
		world.classList.remove("ending"),
	);
	readQuizElement("main").addEventListener("animationend", (event) => {
		if (event.animationName === "land") world.classList.remove("landing");
	});
}
