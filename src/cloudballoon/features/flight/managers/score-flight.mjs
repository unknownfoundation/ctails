// Score changes drive the same scene in questions, verdicts and reports.
import { $, $$, put, world } from "../../../adapters/core.mjs";
import { sittingState } from "../../quiz/managers/sitting-state.mjs";
import { report } from "../../../engine/sitting-report.mjs";
export function land() {
	world.classList.remove("landing");
	world.getBoundingClientRect();
	world.classList.add("landing");
}
export function animateSunVerdict(isRight) {
	world.classList.remove("sun-right", "sun-wrong");
	world.getBoundingClientRect();
	world.classList.add(isRight ? "sun-right" : "sun-wrong");
}
export function setScore() {
	world.style.setProperty("--h", sittingState.sitting.height);
	world.dataset.h = sittingState.sitting.height;
	world.dataset.steps = sittingState.sitting.questions.length;
	world.style.setProperty("--steps", sittingState.sitting.questions.length);
	const { right } = report(sittingState.sitting);
	$$(".question-right, .flag-n").forEach((element) => {
		put(element, "question.right", { n: right });
	});
}
export let rays;
export function bindScoreFlightEndings() {
	rays = $(".rays");
	rays.addEventListener("animationend", () =>
		world.classList.remove("sun-right"),
	);
	$(".pass").addEventListener("animationend", () =>
		world.classList.remove("sun-wrong"),
	);
	$(".flag-cloth").addEventListener("animationend", () =>
		world.classList.remove("ending"),
	);
	$("main").addEventListener("animationend", (event) => {
		if (event.animationName === "land") world.classList.remove("landing");
	});
}
