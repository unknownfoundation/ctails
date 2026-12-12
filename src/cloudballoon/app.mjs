// The guarded quiz startup waits for the catalogue before it begins the entrance.
import { initializeQuizPage } from "./adapters/core.mjs";
import { bindKeyboard } from "../shared/interaction/keyboard.mjs";
import { bindScrollbarRoom } from "../shared/interaction/scrollbar-room.mjs";
import { bindPageNotices } from "../shared/interaction/page-notices.mjs";
import { bindSiteBar } from "../shared/interaction/hold-site-bar.mjs";
import { registerPartsLoader } from "../shared/features/loader.mjs";
import { bindFocusRing } from "../shared/interaction/focus-ring.mjs";
import { bindQuizVisit } from "./features/quiz/managers/quiz-visit.mjs";
import { bindQuizPressSound } from "./features/quiz/managers/press-sound.mjs";
import {
	connectQuizClock,
	syncClock,
} from "./features/quiz/managers/answer-timer.mjs";
import { connectQuestionInput } from "./features/quiz/managers/question-controls.mjs";
import {
	bindQuizSession,
	dispatch,
} from "./features/quiz/managers/quiz-session.mjs";
import {
	bindQuizDialogs,
	openDialog,
} from "./features/quiz/managers/dialogs.mjs";
import { initializeQuestionPartLoader } from "./adapters/question-part-loader.mjs";
import {
	bindQuizSetupControls,
	withdrawSetupRequests,
} from "./features/quiz/managers/quiz-setup.mjs";
import { bindQuizLeave } from "./features/quiz/managers/leave-quiz.mjs";
import { bindQuizAbout } from "./features/quiz/managers/about.mjs";
import { showReviewStorageNotices } from "./adapters/storage-notices.mjs";
import { initializeReviewAddress } from "./features/quiz/managers/review-address.mjs";
import { startVisit } from "./features/quiz/managers/start-visit.mjs";
import { bindQuizEntrance } from "./features/flight/managers/entrance.mjs";
import { bindLogoReplay } from "./features/flight/managers/logo-replay.mjs";
import { bindSkyPress } from "./features/flight/managers/sky-press.mjs";
import { begin } from "./features/quiz/managers/start-sitting.mjs";

export async function startPage(settings) {
	if (!initializeQuizPage(settings)) return;
	bindKeyboard(settings.familyBindings, settings.productBindings);
	bindScrollbarRoom();
	bindPageNotices();
	bindSiteBar();
	registerPartsLoader();
	bindFocusRing();
	bindQuizVisit();
	bindQuizPressSound();
	connectQuizClock(dispatch, openDialog);
	connectQuestionInput(dispatch);
	bindQuizSession(begin);
	bindQuizDialogs(syncClock, withdrawSetupRequests);
	initializeQuestionPartLoader();
	bindQuizSetupControls(begin, startVisit);
	bindQuizLeave();
	bindQuizAbout();
	showReviewStorageNotices();
	initializeReviewAddress();
	await startVisit();
	bindQuizEntrance();
	bindLogoReplay();
	bindSkyPress();
}
