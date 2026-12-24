import { bindQuizEntrance } from "./managers/entrance.mjs";
import { bindLogoReplay } from "./managers/logo-replay.mjs";
import { bindSkyPress } from "./managers/sky-press.mjs";
import { isMastheadLink } from "./adapters/masthead-adapter.mjs";
import {
	isDesktopEntranceVisible,
	readDesktopEntranceCloud,
	readPhoneEntranceCloud,
} from "./adapters/entrance-adapter.mjs";
import {
	showSunVerdict,
	startEnding,
	bindScoreFlightEndings,
	stopEnding,
	showLanding,
	showInitialScore,
	showFlightScore,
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
	showInitialScore,
	showFlightScore,
};
export function bindFlight({
	shouldPartClouds,
	readLastCloud,
	resolveReportFlightScreen,
}) {
	bindQuizEntrance({ shouldPartClouds, readLastCloud });
	bindLogoReplay();
	bindSkyPress(resolveReportFlightScreen);
}
