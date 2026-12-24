// Each group grows once when it first enters view. The catalogue controls remain available during the entrance.

import {
	findElement,
	selectElements,
	setup,
} from "../../../adapters/board-page.mjs";
import { schedulePageTask } from "../../../adapters/page-lifecycle.mjs";
import { readMilliseconds } from "../../../adapters/token-reads.mjs";
import {
	bindLogoPressListeners,
	isTwinkling,
	readGrowingGroups,
	readSetupLogo,
} from "../adapters/entrance-controls.mjs";
import { bindGroupEntrance } from "../adapters/entrance-observer.mjs";
import { paintGrowth } from "../views/entrance-motion.mjs";
import { startLogoTwinkle } from "./entrance-motion.mjs";

// with no logo named, the page's opening replays the catalogue's large one
const startLogoPressTwinkle = (logo = readSetupLogo(setup, findElement)) => {
	// as on the family's other logos, a press while the star still plays starts nothing
	if (!isTwinkling(logo)) startLogoTwinkle(logo, findElement);
};

export const startEntranceGrowth = () => {
	bindGroupEntrance(readGrowingGroups(setup, selectElements), (group) => {
		paintGrowth(group, true);
		schedulePageTask(
			() => paintGrowth(group, false),
			readMilliseconds("--dur-grow"),
		);
	});
};

export const startOpeningLogoTwinkle = () => {
	schedulePageTask(startLogoPressTwinkle, readMilliseconds("--logo-start"));
};

export const startEntrance = () => {
	// a logo outside a link replays its star on a press (one inside a link leaves the page)
	bindLogoPressListeners(selectElements, startLogoPressTwinkle);
};
