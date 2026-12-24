// Each group grows once when it first enters view. The catalogue controls remain available during the entrance.
import { setup, selectElements, findElement } from "../../../board-page.mjs";
import { readMilliseconds } from "../../../adapters/token-reads.mjs";
import { schedulePageTask } from "../../../adapters/page-lifecycle.mjs";
import { bindGroupEntrance } from "../adapters/entrance-observer.mjs";
import {
	writeLogoPressListeners,
	isTwinkling,
	readGrowingGroups,
	readSetupLogo,
} from "../adapters/entrance-controls.mjs";
import {
	stopGrowth,
	startLogoTwinkle,
	startGrowth,
} from "./entrance-motion.mjs";

export function startEntranceGrowth() {
	if (!setup) return;
	bindGroupEntrance(readGrowingGroups(setup, selectElements), (group) => {
		startGrowth(group);
		schedulePageTask(() => stopGrowth(group), readMilliseconds("--dur-grow"));
	});
}
// with no logo named, the page's opening replays the catalogue's large one
export function startLogoPressTwinkle(
	logo = readSetupLogo(setup, findElement),
) {
	if (!logo) return;
	// as on the family's other logos, a press while the star still plays starts nothing
	if (!isTwinkling(logo)) startLogoTwinkle(logo, findElement);
}
export function startEntrance() {
	// a logo outside a link replays its star on a press (one inside a link leaves the page)
	if (setup) writeLogoPressListeners(selectElements, startLogoPressTwinkle);
}
