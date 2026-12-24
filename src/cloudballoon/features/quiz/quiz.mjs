import { frozen } from "../../adapters/core.mjs";
import { bindQuizVisit } from "./managers/quiz-visit.mjs";
import { bindQuizPressSound } from "./managers/press-sound.mjs";
import { connectQuizClock, syncClock } from "./managers/answer-timer.mjs";
import { connectQuestionInput } from "./managers/question-controls.mjs";
import { bindQuizSession, dispatch } from "./managers/quiz-session.mjs";
import { bindQuizDialogs, openDialog } from "./managers/dialogs.mjs";
import { initializeQuestionPartLoader } from "./adapters/question-part-loader.mjs";
import {
	bindQuizSetupControls,
	withdrawSetupRequests,
} from "./managers/quiz-setup.mjs";
import { bindQuizLeave } from "./managers/leave-quiz.mjs";
import { bindQuizAbout } from "./managers/about.mjs";
import { showReviewStorageNotices } from "./adapters/storage-notices.mjs";
import {
	dialogAt,
	initializeReviewAddress,
} from "./managers/review-address.mjs";
import { startVisit } from "./managers/start-visit.mjs";
import { begin } from "./managers/start-sitting.mjs";
import { readReportScreen } from "./managers/quiz-flight.mjs";
export const shouldPartClouds = () => !frozen && !dialogAt;
export function bindQuiz(operations) {
	bindQuizVisit();
	bindQuizPressSound();
	connectQuizClock(dispatch, openDialog);
	connectQuestionInput(dispatch);
	bindQuizSession(begin, operations);
	bindQuizDialogs(syncClock, withdrawSetupRequests);
	initializeQuestionPartLoader();
	bindQuizSetupControls(begin, startVisit);
	bindQuizLeave();
	bindQuizAbout();
	showReviewStorageNotices();
	initializeReviewAddress();
	return startVisit();
}

export { readReportScreen };
