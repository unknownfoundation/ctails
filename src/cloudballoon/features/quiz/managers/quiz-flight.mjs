import { $$, put } from "../../../adapters/core.mjs";
import { report } from "../engine/sitting-report.mjs";
import { paintQuestionScore } from "../views/live-question.mjs";
import { sittingState } from "./sitting-state.mjs";

export let flight;

export function connectQuizFlight(operations) {
	flight = operations;
}

export function publishScore() {
	const { height, questions } = sittingState.sitting;
	const { right } = report(sittingState.sitting);
	flight.setScore({ height, steps: questions.length, right });
	paintQuestionScore($$(".question-right"), right, put);
}

export function readReportScreen() {
	const { sitting } = sittingState;
	if (sitting?.phase !== "report") return "ordinary";
	return report(sitting).summit ? "summit" : "end";
}
