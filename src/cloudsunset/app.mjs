// The site starts each feature and lands its address once the page and fonts are ready.

import { bindFocusRing } from "../shared/keyboard/focus-ring.mjs";
import { bindKeyboard } from "../shared/keyboard/keyboard.mjs";
import { bindScrollbarRoom } from "../shared/windows/bind-scrollbar-room.mjs";
import {
	afterOpeningFonts,
	bindOpeningSelection,
	hasPageSound,
	readPageRoot,
} from "./adapters/opening-page.mjs";
import { bindAboutDialog } from "./features/about/about.mjs";
import {
	applyAddressedSearch,
	bindEntryDisclosure,
	bindRegisterControls,
	bindRegisterFocus,
	bindRegisterSearch,
	initializeRegister,
	landAddressedSearch,
	markCountsLive,
	openFromHash,
	prepareRegisterVisibility,
	prepareWalk,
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
} from "./views/page-state.mjs";

export function startPage(settings) {
	const { params, reviewQuery } = settings;
	initializeRegister(settings, showSceneDay);
	bindKeyboard(settings.familyBindings, settings.productBindings);
	bindScrollbarRoom();
	bindFocusRing();
	bindRegisterControls();
	bindSceneReplay(reviewQuery.has(params.peck));
	bindEntryDisclosure();
	bindRegisterSearch();
	bindAboutDialog(reviewQuery.get(params.dialog) === "about");
	bindRegisterFocus();
	bindGroupDrawings();

	const root = readPageRoot();
	paintScriptReady(root);
	bindOpeningSelection(prepareRegisterVisibility());
	if (hasPageSound()) paintSoundAvailable(root);
	showDial();
	showOpeningDay();
	const addressedSearch = reviewQuery.get(params.q);
	applyAddressedSearch(addressedSearch);
	markCountsLive();
	afterOpeningFonts(() => {
		landAddressedSearch(addressedSearch);
		openFromHash();
		paintPageLive(readPageRoot());
	});
	bindSceneEntrance(prepareWalk(reviewQuery.get(params.walk)));
}
