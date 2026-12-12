// The start: the dial shown, the day the address asks for (or the build's) shown and the list settled on it; an
// address with ?q= lands on the search, its rows under it; #<id> opens that entry. Counts recount from here on, and
// transitions follow the hand only after the first paint, so an address with ?at= lands without a slide.
import {
	root,
	dial,
	input,
	params,
	PARAM,
	initializeRegister,
} from "./adapters/register-page.mjs";
import { bindWrappedSelection } from "../shared/interaction/wrapped-selection.mjs";
import { show } from "./features/register/managers/day-display.mjs";
import {
	settleList,
	initializeRegisterOrder,
} from "./features/register/managers/settle-register.mjs";
import {
	q,
	filter,
	finder,
	bindRegisterSearch,
} from "./features/register/managers/search.mjs";
import {
	openFromHash,
	bindRegisterAddress,
} from "./features/register/managers/address.mjs";
import { markCountsLive } from "./features/register/managers/counts.mjs";
import { bindKeyboard } from "../shared/interaction/keyboard.mjs";
import { bindScrollbarRoom } from "../shared/interaction/scrollbar-room.mjs";
import { bindFocusRing } from "../shared/interaction/focus-ring.mjs";
import { indexRegisterCounts } from "./features/register/managers/count-index.mjs";
import { indexRetirementQuestions } from "./features/register/managers/web-search.mjs";
import { bindEntryContext } from "./features/register/managers/entry-context.mjs";
import { bindDateDial } from "./features/register/managers/date-dial.mjs";
import { bindHeroOrder } from "./features/register/managers/hero-order.mjs";
import { bindPeriodJumps } from "./features/register/managers/period-jump.mjs";
import { bindHeronVisibility } from "./features/scene/managers/heron-visibility.mjs";
import { bindHeronReplay } from "./features/scene/managers/heron-replay.mjs";
import { bindDrawingReplay } from "./features/scene/managers/drawing-replay.mjs";
import { bindEntryDisclosure } from "./features/register/managers/entry-disclosure.mjs";
import { bindAboutDialog } from "./features/about/about-manager.mjs";
import { bindRegisterFocus } from "./features/register/managers/focus.mjs";
import { bindGroupDrawings } from "./features/scene/managers/group-drawings.mjs";
import { bindEntrance } from "./features/scene/managers/entrance.mjs";

export function startPage(settings) {
	initializeRegister(settings);
	bindKeyboard(settings.familyBindings, settings.productBindings);
	bindScrollbarRoom();
	bindFocusRing();
	indexRegisterCounts();
	initializeRegisterOrder();
	indexRetirementQuestions();
	bindEntryContext();
	bindRegisterAddress();
	bindDateDial();
	bindHeroOrder();
	bindPeriodJumps();
	bindHeronVisibility();
	bindHeronReplay();
	bindDrawingReplay();
	bindEntryDisclosure();
	bindRegisterSearch();
	bindAboutDialog();
	bindRegisterFocus();
	bindGroupDrawings();

	root.classList.add("js", "has-dial");
	bindWrappedSelection(document, window, document.querySelector(".sec-lists"));
	if (window.CTales?.sound) root.classList.add("has-sound");
	dial.hidden = false;
	show(Number(input.value));
	settleList(Number(input.value));
	const addressedSearch = params.get(PARAM.q);
	if (addressedSearch) {
		q.value = addressedSearch;
		filter(addressedSearch);
	}
	function finishOpening() {
		if (addressedSearch && q.value === addressedSearch)
			finder.scrollIntoView({ block: "start" });
		openFromHash();
		root.classList.add("is-live");
	}
	markCountsLive();
	// The address lands after the browser's own fragment scroll and after fonts have set the row heights.
	const scheduleOpening = () =>
		requestAnimationFrame(() => requestAnimationFrame(finishOpening));
	function landAfterFonts() {
		document.fonts.ready.then(scheduleOpening).catch((error) => {
			console.error("Could not settle the register fonts", error);
			scheduleOpening();
		});
	}
	if (document.readyState === "complete") landAfterFonts();
	else window.addEventListener("load", landAfterFonts, { once: true });
	bindEntrance();
}
