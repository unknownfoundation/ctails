// The logo keeps a press during its entrance and replays after the entrance finishes.

import { readQuizElement } from "../../../adapters/page-elements.mjs";
import {
	paintLogoRaised,
	paintLogoReplaying,
	paintLogoRest,
} from "../views/logo-replay.mjs";

const ENTRANCE = "masthead-aerostat-rise";

const REPLAY = "masthead-again";

export const bindLogoReplay = () => {
	const aerostat = readQuizElement(".masthead-large .masthead-aerostat");
	let replayAfterEntrance = false;
	let isReplaying = false;
	const startLogoReplay = () => {
		isReplaying = true;
		paintLogoReplaying(aerostat);
	};
	aerostat.addEventListener("animationend", (event) => {
		if (event.target !== aerostat) return;
		if (event.animationName === ENTRANCE) {
			paintLogoRaised(aerostat);
			if (replayAfterEntrance) startLogoReplay();
			replayAfterEntrance = false;
		}
		if (event.animationName === REPLAY) {
			isReplaying = false;
			paintLogoRest(aerostat);
		}
	});
	aerostat.closest("svg").addEventListener("click", () => {
		if (isReplaying) return;
		if (
			aerostat
				.getAnimations()
				.some(
					(animation) =>
						animation.animationName === ENTRANCE &&
						(animation.pending || animation.playState === "running"),
				)
		)
			replayAfterEntrance = true;
		else startLogoReplay();
	});
};
