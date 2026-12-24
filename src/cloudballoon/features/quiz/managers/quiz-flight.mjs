import { listQuizElements, writeWord } from "../../../adapters/core.mjs";
import { buildSittingReport } from "../engine/sitting-report.mjs";
import { paintQuestionScore } from "../views/live-question.mjs";
import { sittingState } from "./sitting-state.mjs";

export let flight;

export function bindQuizFlight(operations) {
	flight = operations;
}

export function showCurrentScore() {
	const { height, questions } = sittingState.sitting;
	const { right } = buildSittingReport(sittingState.sitting);
	flight.showFlightScore({ height, steps: questions.length, right });
	paintQuestionScore(listQuizElements(".question-right"), right, writeWord);
}

export function resolveReportFlightScreen() {
	const { sitting } = sittingState;
	if (sitting?.phase !== "report") return "ordinary";
	return buildSittingReport(sitting).summit ? "summit" : "end";
}
