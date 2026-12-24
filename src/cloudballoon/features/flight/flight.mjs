import { bindQuizEntrance } from "./managers/entrance.mjs";
import { bindLogoReplay } from "./managers/logo-replay.mjs";
import { bindSkyPress } from "./managers/sky-press.mjs";
import {
	animateSunVerdict,
	beginEnding,
	bindScoreFlightEndings,
	clearEnding,
	land,
	resetScore,
	setScore,
} from "./managers/score-flight.mjs";
export const scoreFlight = {
	animateSunVerdict,
	beginEnding,
	bindScoreFlightEndings,
	clearEnding,
	land,
	resetScore,
	setScore,
};
export function bindFlight({ shouldPartClouds, readReportScreen }) {
	bindQuizEntrance({ shouldPartClouds });
	bindLogoReplay();
	bindSkyPress(readReportScreen);
}
