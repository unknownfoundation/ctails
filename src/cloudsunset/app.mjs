// The site starts each feature and lands its address once the page and fonts are ready.

import { bindFocusRing } from "../shared/keyboard/focus-ring.mjs";
import { bindMotionPreference } from "../shared/motion/motion.mjs";
import { bindKeyboard } from "../shared/keyboard/keyboard.mjs";
import { bindScrollbarRoom } from "../shared/windows/bind-scrollbar-room.mjs";
import {
	scheduleAfterOpeningFonts,
	bindOpeningSelection,
	hasPageSound,
	readPageRoot,
} from "./adapters/opening-page.mjs";
import { buildAboutDialogControls } from "./features/about/about.mjs";
import { readFootHeron } from "./features/foot/foot.mjs";
import { buildLayout } from "./features/layout/layout.mjs";
import {
	applyAddressedSearch,
	bindEntryDisclosure,
	bindRegisterControls,
	bindRegisterFocus,
	bindRegisterSearch,
	startRegisterPage,
	applyAddressedSearchLanding,
	startLiveCounts,
	showAddressedEntry,
	showRegisterVisibility,
	buildAddressedWalk,
	readGroupDrawings,
	showDial,
	showOpeningDay,
} from "./features/register/register.mjs";
import {
	bindGroupDrawings,
	bindSceneEntrance,
	bindSceneReplay,
	showSceneDay,
} from "./features/scene/scene.mjs";
import {
	paintPageLive,
	paintScriptReady,
	paintSoundAvailable,
} from "./shared/page-state.mjs";

export const startPage = (settings) => {
	const { params: parameters, reviewQuery } = settings;
	startRegisterPage(settings, showSceneDay);
	bindKeyboard(settings.familyBindings, settings.productBindings);
	bindMotionPreference();
	bindScrollbarRoom();
	bindFocusRing();
	bindRegisterControls(buildLayout(), () => about.hide());
	bindSceneReplay(reviewQuery.get(parameters.heron) === "pecks", {
		readFootHeron,
		readGroupDrawings,
	});
	bindEntryDisclosure();
	bindRegisterSearch();
	const about = buildAboutDialogControls(
		reviewQuery.get(parameters.dialog) === "about",
	);
	bindRegisterFocus();
	bindGroupDrawings(readGroupDrawings);

	const root = readPageRoot();
	paintScriptReady(root);
	bindOpeningSelection(showRegisterVisibility());
	if (hasPageSound()) paintSoundAvailable(root);
	showDial();
	showOpeningDay();
	const addressedSearch = reviewQuery.get(parameters.search);
	applyAddressedSearch(addressedSearch);
	startLiveCounts();
	scheduleAfterOpeningFonts(() => {
		applyAddressedSearchLanding(addressedSearch);
		showAddressedEntry();
		paintPageLive(readPageRoot());
	});
	bindSceneEntrance(
		buildAddressedWalk(reviewQuery.get(parameters["day-moves-to"])),
	);
};
