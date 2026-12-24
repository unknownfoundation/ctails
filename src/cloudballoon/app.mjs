// The guarded quiz startup waits for the catalogue before it begins the entrance.
import { startQuizPage } from "./adapters/core.mjs";
import { bindMotionPreference } from "../shared/motion/motion.mjs";
import { bindKeyboard } from "../shared/keyboard/keyboard.mjs";
import { bindScrollbarRoom } from "../shared/windows/bind-scrollbar-room.mjs";
import { bindPageNotices } from "../shared/windows/page-notices.mjs";
import { bindSiteBar } from "../shared/navigation/bind-site-bar.mjs";
import { writePartsLoader } from "../shared/parts/write-parts-loader.mjs";
import { bindFocusRing } from "../shared/keyboard/focus-ring.mjs";
import {
	bindQuiz,
	readQuizElements,
	resolveReportFlightScreen,
	shouldPartClouds,
} from "./features/quiz/quiz.mjs";
import {
	bindFlight,
	isDesktopEntranceVisible,
	isMastheadLink,
	readDesktopEntranceCloud,
	readPhoneEntranceCloud,
	scoreFlight,
} from "./features/flight/flight.mjs";
import { readEntranceCloud } from "./features/layout/layout.mjs";

export const readLastCloud = () =>
	readEntranceCloud({
		isDesktopEntranceVisible,
		readDesktopEntranceCloud,
		readPhoneEntranceCloud,
	});

export async function startPage(settings) {
	if (!startQuizPage(settings, readQuizElements)) return;
	bindKeyboard(settings.familyBindings, settings.productBindings);
	bindMotionPreference();
	bindScrollbarRoom();
	bindPageNotices();
	bindSiteBar();
	writePartsLoader();
	bindFocusRing();
	await bindQuiz(scoreFlight, isMastheadLink);
	bindFlight({
		shouldPartClouds: shouldPartClouds(),
		readLastCloud,
		resolveReportFlightScreen,
	});
}
