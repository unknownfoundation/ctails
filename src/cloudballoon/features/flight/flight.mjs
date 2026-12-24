import {
	isDesktopEntranceVisible,
	readDesktopEntranceCloud,
	readPhoneEntranceCloud,
} from "./adapters/entrance-adapter.mjs";
import { isMastheadLink } from "./adapters/masthead-adapter.mjs";
import { bindQuizEntrance } from "./managers/entrance.mjs";
import { bindLogoReplay } from "./managers/logo-replay.mjs";
import {
	bindScoreFlightEndings,
	showFlightScore,
	showInitialScore,
	showLanding,
	showSunVerdict,
	startEnding,
	stopEnding,
} from "./managers/score-flight.mjs";
import { bindSkyPress } from "./managers/sky-press.mjs";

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

export const bindFlight = ({
	shouldPartClouds,
	readLastCloud,
	resolveReportFlightScreen,
}) => {
	bindQuizEntrance({ shouldPartClouds, readLastCloud });
	bindLogoReplay();
	bindSkyPress(resolveReportFlightScreen);
};
