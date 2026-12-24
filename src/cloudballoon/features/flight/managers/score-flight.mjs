// Score changes drive the same scene in questions, verdicts and reports.
import { $, put, world } from "../../../adapters/core.mjs";
let sunMotion = null;

export function land() {
	world.classList.remove("landing");
	world.getBoundingClientRect();
	world.classList.add("landing");
}
export function animateSunVerdict(isRight) {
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
function finishSunMotion(motion) {
	if (sunMotion === motion) sunMotion = null;
	world.classList.remove(motion);
}
export function setScore({ height, steps, right }) {
	world.style.setProperty("--h", height);
	world.style.setProperty("--steps", steps);
	put($(".flag-n"), "question.right", { n: right });
}
export function resetScore() {
	sunMotion = null;
	world.style.setProperty("--h", 0);
	world.classList.remove("ending", "landing", "sun-right", "sun-wrong");
}
export function beginEnding() {
	world.classList.add("ending");
}
export function clearEnding() {
	world.classList.remove("ending");
}
export let rays;
export function bindScoreFlightEndings() {
	rays = $(".rays");
	rays.addEventListener("animationend", () => finishSunMotion("sun-right"));
	$(".pass").addEventListener("animationend", () =>
		finishSunMotion("sun-wrong"),
	);
	$(".flag-cloth").addEventListener("animationend", () =>
		world.classList.remove("ending"),
	);
	$("main").addEventListener("animationend", (event) => {
		if (event.animationName === "land") world.classList.remove("landing");
	});
}
