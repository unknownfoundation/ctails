// The guarded quiz startup waits for the catalogue before it begins the entrance.
import { initializeQuizPage } from "./adapters/core.mjs";
import { bindKeyboard } from "../shared/keyboard/keyboard.mjs";
import { bindScrollbarRoom } from "../shared/windows/bind-scrollbar-room.mjs";
import { bindPageNotices } from "../shared/windows/page-notices.mjs";
import { bindSiteBar } from "../shared/navigation/bind-site-bar.mjs";
import { writePartsLoader } from "../shared/parts/write-parts-loader.mjs";
import { bindFocusRing } from "../shared/keyboard/focus-ring.mjs";
import {
	bindQuiz,
	readReportScreen,
	shouldPartClouds,
} from "./features/quiz/quiz.mjs";
import { bindFlight, scoreFlight } from "./features/flight/flight.mjs";

export async function startPage(settings) {
	if (!initializeQuizPage(settings)) return;
	bindKeyboard(settings.familyBindings, settings.productBindings);
	bindScrollbarRoom();
	bindPageNotices();
	bindSiteBar();
	writePartsLoader();
	bindFocusRing();
	await bindQuiz(scoreFlight);
	bindFlight({ shouldPartClouds: shouldPartClouds(), readReportScreen });
}
