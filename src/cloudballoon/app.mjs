// The guarded quiz startup waits for the catalogue before it begins the entrance.

import { bindFocusRing } from "../shared/keyboard/focus-ring.mjs";
import { bindKeyboard } from "../shared/keyboard/keyboard.mjs";
import { bindMotionPreference } from "../shared/motion/motion.mjs";
import { bindSiteBar } from "../shared/navigation/bind-site-bar.mjs";
import { writePartsLoader } from "../shared/parts/write-parts-loader.mjs";
import { bindScrollbarRoom } from "../shared/windows/bind-scrollbar-room.mjs";
import { bindPageNotices } from "../shared/windows/page-notices.mjs";
import { writeQuizPageBindings } from "./adapters/page-elements.mjs";
import {
	bindFlight,
	isDesktopEntranceVisible,
	isMastheadLink,
	readDesktopEntranceCloud,
	readPhoneEntranceCloud,
	scoreFlight,
} from "./features/flight/flight.mjs";
import { readEntranceCloud } from "./features/layout/layout.mjs";
import {
	bindQuiz,
	readQuizElements,
	resolveReportFlightScreen,
	resolveReviewOpening,
} from "./features/quiz/quiz.mjs";

const readLastCloud = () =>
	readEntranceCloud({
		isDesktopEntranceVisible,
		readDesktopEntranceCloud,
		readPhoneEntranceCloud,
	});

/** @public The generated page start code calls this entry. */
export const startPage = async (settings) => {
	const opening = writeQuizPageBindings(readQuizElements, () =>
		resolveReviewOpening(settings, isMastheadLink),
	);
	if (!opening) return;
	bindKeyboard(settings.familyBindings, settings.productBindings);
	bindMotionPreference();
	bindScrollbarRoom();
	bindPageNotices();
	bindSiteBar();
	writePartsLoader();
	bindFocusRing();
	await bindQuiz(scoreFlight, isMastheadLink, opening.visit);
	bindFlight({
		shouldPartClouds: opening.hasEntrance,
		readLastCloud,
		resolveReportFlightScreen,
	});
};
