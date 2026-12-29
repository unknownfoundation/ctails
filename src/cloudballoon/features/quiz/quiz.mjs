import { bindQuestionPartLoader } from "./adapters/question-part-loader.mjs";
import { readQuizElements } from "./adapters/quiz-elements.mjs";
import {
	ABOUT_DIALOG_ID,
	AWAY_DIALOG_ID,
	BACK_ACTION,
	CATALOGUE_ID,
	END_ID,
	LEAVE_ACTION,
	LEAVE_DIALOG_ID,
	QUIZ_ROW_CLASS,
	RESUME_ACTION,
	SETUP_DIALOG_ID,
	START_ACTION,
	STAY_ACTION,
} from "./consts/quiz-selectors.mjs";
import { selectCorrectChoices } from "./engine/answer-choices.mjs";
import { applyRecordFreeze } from "./engine/apply-record-freeze.mjs";
import {
	buildQuestionSource,
	listQuestionCardKeys,
} from "./engine/evidence.mjs";
import { countAvailableQuestions } from "./engine/quiz-availability.mjs";
import { applySittingInput, buildSittingOpening } from "./engine/sitting.mjs";
import { buildSittingReport } from "./engine/sitting-report.mjs";
import { bindQuizAbout } from "./managers/about.mjs";
import { applyClockState, bindQuizClock } from "./managers/answer-timer.mjs";
import { bindQuizDialogs, showDialog } from "./managers/dialogs.mjs";
import { bindQuizLeave } from "./managers/leave-quiz.mjs";
import { buildMissedAnswersView } from "./managers/missed-answers-presentation.mjs";
import { bindQuizPressSound } from "./managers/press-sound.mjs";
import { bindQuestionDispatch } from "./managers/question-controls.mjs";
import { buildQuestionView } from "./managers/question-presentation.mjs";
import { resolveReportFlightScreen } from "./managers/quiz-flight.mjs";
import { applyQuizInput, bindQuizSession } from "./managers/quiz-session.mjs";
import {
	bindQuizSetupControls,
	stopSetupRequests,
} from "./managers/quiz-setup.mjs";
import { bindQuizVisit } from "./managers/quiz-visit.mjs";
import { resolveReviewOpening } from "./managers/review-address.mjs";
import { startQuizSitting } from "./managers/start-sitting.mjs";
import { startVisit } from "./managers/start-visit.mjs";
import { renderChoiceFace } from "./views/render-choice-face.mjs";

export {
	ABOUT_DIALOG_ID,
	AWAY_DIALOG_ID,
	applyRecordFreeze,
	applySittingInput,
	BACK_ACTION,
	CATALOGUE_ID,
	END_ID,
	buildMissedAnswersView,
	buildQuestionSource,
	buildQuestionView,
	buildSittingOpening,
	buildSittingReport,
	countAvailableQuestions,
	LEAVE_ACTION,
	LEAVE_DIALOG_ID,
	QUIZ_ROW_CLASS,
	renderChoiceFace,
	listQuestionCardKeys,
	RESUME_ACTION,
	readQuizElements,
	resolveReportFlightScreen,
	resolveReviewOpening,
	SETUP_DIALOG_ID,
	START_ACTION,
	STAY_ACTION,
	selectCorrectChoices,
};

export const bindQuiz = (operations, isMastheadLink, visit) => {
	bindQuizVisit();
	bindQuizPressSound();
	bindQuizClock(applyQuizInput, showDialog);
	bindQuestionDispatch(applyQuizInput);
	bindQuizSession(startQuizSitting, operations, isMastheadLink);
	bindQuizDialogs(applyClockState, stopSetupRequests);
	bindQuestionPartLoader();
	bindQuizSetupControls(startQuizSitting);
	bindQuizLeave(isMastheadLink);
	bindQuizAbout();
	return startVisit(visit);
};
