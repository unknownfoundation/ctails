import {
	SETUP_DIALOG_ID,
	LEAVE_DIALOG_ID,
	AWAY_DIALOG_ID,
	ABOUT_DIALOG_ID,
	BACK_ACTION,
	START_ACTION,
	RESUME_ACTION,
	STAY_ACTION,
	LEAVE_ACTION,
} from "./consts/quiz-selectors.mjs";
import { reviewState } from "../../adapters/core.mjs";
import { bindQuizVisit } from "./managers/quiz-visit.mjs";
import { bindQuizPressSound } from "./managers/press-sound.mjs";
import { bindQuizClock, applyClockState } from "./managers/answer-timer.mjs";
import { bindQuestionDispatch } from "./managers/question-controls.mjs";
import { bindQuizSession, applyQuizInput } from "./managers/quiz-session.mjs";
import { bindQuizDialogs, showDialog } from "./managers/dialogs.mjs";
import { startQuestionPartLoader } from "./adapters/question-part-loader.mjs";
import {
	bindQuizSetupControls,
	stopSetupRequests,
} from "./managers/quiz-setup.mjs";
import { bindQuizLeave } from "./managers/leave-quiz.mjs";
import { bindQuizAbout } from "./managers/about.mjs";
import { showReviewStorageNotices } from "./adapters/storage-notices.mjs";
import { dialogAt, readReviewAddress } from "./managers/review-address.mjs";
import { startVisit } from "./managers/start-visit.mjs";
import { startQuizSitting } from "./managers/start-sitting.mjs";
import { resolveReportFlightScreen } from "./managers/quiz-flight.mjs";
import { readQuizElements } from "./adapters/quiz-elements.mjs";
import { selectCorrectChoices } from "./engine/answer-choices.mjs";
import { listQuestionCardKeys } from "./engine/evidence.mjs";
import { applyRecordFreeze } from "./engine/apply-record-freeze.mjs";
import { countAvailableQuestions } from "./engine/quiz-availability.mjs";
import { buildSittingReport } from "./engine/sitting-report.mjs";
import { buildSittingOpening, applySittingInput } from "./engine/sitting.mjs";
import { buildMissedAnswersView } from "./managers/missed-answers-presentation.mjs";
import { buildQuestionView } from "./managers/question-presentation.mjs";

export {
	listQuestionCardKeys,
	countAvailableQuestions,
	applyRecordFreeze,
	buildQuestionView,
	readQuizElements,
	resolveReportFlightScreen,
	buildSittingReport,
	buildMissedAnswersView,
	selectCorrectChoices,
	buildSittingOpening,
	applySittingInput,
	SETUP_DIALOG_ID,
	LEAVE_DIALOG_ID,
	AWAY_DIALOG_ID,
	ABOUT_DIALOG_ID,
	BACK_ACTION,
	START_ACTION,
	RESUME_ACTION,
	STAY_ACTION,
	LEAVE_ACTION,
};

export const shouldPartClouds = () => !(reviewState || dialogAt);
export function bindQuiz(operations, isMastheadLink) {
	bindQuizVisit();
	bindQuizPressSound();
	bindQuizClock(applyQuizInput, showDialog);
	bindQuestionDispatch(applyQuizInput);
	bindQuizSession(startQuizSitting, operations);
	bindQuizDialogs(applyClockState, stopSetupRequests);
	startQuestionPartLoader();
	bindQuizSetupControls(startQuizSitting, startVisit);
	bindQuizLeave(isMastheadLink);
	bindQuizAbout();
	showReviewStorageNotices();
	readReviewAddress();
	return startVisit();
}
