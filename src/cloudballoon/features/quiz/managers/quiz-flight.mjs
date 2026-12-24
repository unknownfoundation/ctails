import { listQuizElements } from "../../../adapters/page-elements.mjs";
import { writeWord } from "../../../adapters/script-words.mjs";
import { REPORT_PHASE } from "../consts/sitting-phase.mjs";
import { buildSittingReport } from "../engine/sitting-report.mjs";
import { paintQuestionScore } from "../views/live-question.mjs";
import { sittingState } from "./sitting-state.mjs";

export let flight;

export const bindQuizFlight = (operations) => {
	flight = operations;
};

export const showCurrentScore = () => {
	const { height } = sittingState.sitting;
	const { right, questionCount } = buildSittingReport(sittingState.sitting);
	flight.showFlightScore({ height, steps: questionCount, right });
	paintQuestionScore(listQuizElements(".question-right"), right, writeWord);
};

export const resolveReportFlightScreen = () => {
	const { sitting } = sittingState;
	if (sitting?.phase !== REPORT_PHASE) return "ordinary";
	return buildSittingReport(sitting).summit ? "summit" : "end";
};
