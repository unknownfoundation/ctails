// The guarded quiz startup waits for the catalogue before it begins the entrance.
import { initializeQuizPage } from "./adapters/core.mjs";
import { bindKeyboard } from "../shared/interaction/keyboard.mjs";
import { bindScrollbarRoom } from "../shared/interaction/scrollbar-room.mjs";
import { bindPageNotices } from "../shared/interaction/page-notices.mjs";
import { bindSiteBar } from "../shared/interaction/hold-site-bar.mjs";
import { registerPartsLoader } from "../shared/features/loader.mjs";
import { bindFocusRing } from "../shared/interaction/focus-ring.mjs";
import { bindQuizVisit } from "./managers/session/quiz-visit.mjs";
import { bindQuizPressSound } from "./managers/session/press-sound.mjs";
import {
	connectQuizClock,
	syncClock,
} from "./managers/session/answer-timer.mjs";
import { connectQuestionInput } from "./managers/session/question-controls.mjs";
import { bindQuizSession, dispatch } from "./managers/session/quiz-session.mjs";
import { bindQuizDialogs, openDialog } from "./managers/session/dialogs.mjs";
import { initializeQuestionPartLoader } from "./adapters/question-part-loader.mjs";
import {
	bindQuizSetupControls,
	withdrawSetupRequests,
} from "./managers/session/quiz-setup.mjs";
import { bindQuizLeave } from "./managers/session/leave-quiz.mjs";
import { bindQuizAbout } from "./managers/session/about.mjs";
import { showReviewStorageNotices } from "./adapters/storage-notices.mjs";
import { initializeReviewAddress } from "./managers/session/review-address.mjs";
import { startVisit } from "./managers/session/start-visit.mjs";
import { bindQuizEntrance } from "./managers/scene/entrance.mjs";
import { bindLogoReplay } from "./managers/scene/logo-replay.mjs";
import { bindSkyPress } from "./managers/scene/sky-press.mjs";
import { begin } from "./managers/session/start-sitting.mjs";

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
