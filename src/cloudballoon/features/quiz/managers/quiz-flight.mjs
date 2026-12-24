import { selectElements, writeWord } from "../../../adapters/core.mjs";
import { buildSittingReport } from "../engine/sitting-report.mjs";
import { paintQuestionScore } from "../views/live-question.mjs";
import { sittingState } from "./sitting-state.mjs";

export let flight;

export function bindQuizFlight(operations) {
	flight = operations;
}

export function paintCurrentScore() {
	const { height, questions } = sittingState.sitting;
	const { right } = buildSittingReport(sittingState.sitting);
	flight.paintScore({ height, steps: questions.length, right });
	paintQuestionScore(selectElements(".question-right"), right, writeWord);
}

export function readReportScreen() {
	const { sitting } = sittingState;
	if (sitting?.phase !== "report") return "ordinary";
	return buildSittingReport(sitting).summit ? "summit" : "end";
}
