import { bindQuizEntrance } from "./managers/entrance.mjs";
import { bindLogoReplay } from "./managers/logo-replay.mjs";
import { bindSkyPress } from "./managers/sky-press.mjs";
import { isMastheadLink } from "./masthead-adapter.mjs";
import {
	isDesktopEntranceVisible,
	readDesktopEntranceCloud,
	readPhoneEntranceCloud,
} from "./entrance-adapter.mjs";
import {
	showSunVerdict,
	startEnding,
	bindScoreFlightEndings,
	stopEnding,
	showLanding,
	paintInitialScore,
	paintScore,
} from "./managers/score-flight.mjs";

export {
	isDesktopEntranceVisible,
	isMastheadLink,
	readDesktopEntranceCloud,
	readPhoneEntranceCloud,
};

export const scoreFlight = {
	showSunVerdict,
	startEnding,
	bindScoreFlightEndings,
	stopEnding,
	showLanding,
	paintInitialScore,
	paintScore,
};
export function bindFlight({
	shouldPartClouds,
	readLastCloud,
	readReportScreen,
}) {
	bindQuizEntrance({ shouldPartClouds, readLastCloud });
	bindLogoReplay();
	bindSkyPress(readReportScreen);
}
