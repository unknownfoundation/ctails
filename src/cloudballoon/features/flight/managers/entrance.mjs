// The last visible cloud ends the entrance, including the second pair on desktop.

import { readReducedMotion } from "../../../../shared/adapters/screen.mjs";
import { scheduleFrame } from "../../../adapters/browser-time.mjs";
import { world } from "../../../adapters/page-elements.mjs";
import {
	paintCloudsParted,
	paintEntranceFinished,
	paintEntranceSettled,
	paintEntranceStarted,
} from "../views/entrance.mjs";
import { showSunVerdict } from "./score-flight.mjs";

const showPartingClouds = () => scheduleFrame(() => paintCloudsParted(world));

export const bindQuizEntrance = ({ shouldPartClouds, readLastCloud }) => {
	scheduleFrame(() => scheduleFrame(() => paintEntranceSettled(world)));
	if (shouldPartClouds) {
		if (readReducedMotion()) {
			showSunVerdict(true);
			return;
		}
		paintEntranceStarted(world);
		if (document.readyState === "complete") showPartingClouds();
		else
			window.addEventListener("load", () => showPartingClouds(), {
				once: true,
			});
		const lastCloud = readLastCloud();
		lastCloud.addEventListener(
			"animationend",
			() => {
				paintEntranceFinished(world);
				showSunVerdict(true);
			},
			{ once: true },
		);
	}
};
