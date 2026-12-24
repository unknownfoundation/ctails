// Each group grows once when it first enters view. The catalogue controls remain available during the entrance.
import { setup, $$, $ } from "../../../board-page.mjs";
import { readMilliseconds } from "../../../adapters/token-reads.mjs";
import { schedulePageTask } from "../../../adapters/page-lifecycle.mjs";
import { observeGroupEntrance } from "../adapters/entrance-observer.mjs";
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

export function grow() {
	if (!setup) return;
	observeGroupEntrance(readGrowingGroups(setup, $$), (group) => {
		startGrowth(group);
		schedulePageTask(() => stopGrowth(group), readMilliseconds("--dur-grow"));
	});
}
// with no logo named, the page's opening replays the catalogue's large one
export function twinkle(logo = readSetupLogo(setup, $)) {
	if (!logo) return;
	// as on the family's other logos, a press while the star still plays starts nothing
	if (!isTwinkling(logo)) startLogoTwinkle(logo, $);
}
export function initializeEntrance() {
	// a logo outside a link replays its star on a press (one inside a link leaves the page)
	if (setup) writeLogoPressListeners($$, twinkle);
}
