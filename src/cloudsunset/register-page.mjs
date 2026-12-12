// The start: the dial shown, the day the address asks for (or the build's) shown and the list settled on it; an
// address with ?q= lands on the search, its rows under it; #<id> opens that entry. Counts recount from here on, and
// transitions follow the hand only after the first paint, so an address with ?at= lands without a slide.
import { root, dial, input, params, PARAM, initializeRegister } from "./chronology/core.mjs";
import { bindWrappedSelection } from "../shared/interaction/wrapped-selection.mjs";
import { show } from "./managers/register/day-display.mjs";
import { settleList, initializeRegisterOrder } from "./managers/register/settle-register.mjs";
import { q, filter, finder, bindRegisterSearch } from "./managers/register/search.mjs";
import { openFromHash, bindRegisterAddress } from "./managers/register/address.mjs";
import { markCountsLive } from "./managers/register/counts.mjs";
import { bindKeyboard } from "../shared/interaction/keyboard.mjs";
import { bindScrollbarRoom } from "../shared/interaction/scrollbar-room.mjs";
import { bindFocusRing } from "../shared/interaction/focus-ring.mjs";
import { indexRegisterCounts } from "./managers/register/count-index.mjs";
import { indexRetirementQuestions } from "./views/register/web-search.mjs";
import { bindEntryContext } from "./managers/register/entry-context.mjs";
import { bindDateDial } from "./managers/register/date-dial.mjs";
import { bindHeroOrder } from "./managers/register/hero-order.mjs";
import { bindPeriodJumps } from "./managers/register/period-jump.mjs";
import { bindHeronVisibility } from "./managers/scene/heron-visibility.mjs";
import { bindHeronReplay } from "./managers/scene/heron-replay.mjs";
import { bindDrawingReplay } from "./managers/scene/drawing-replay.mjs";
import { bindEntryDisclosure } from "./managers/register/entry-disclosure.mjs";
import { bindAboutDialog } from "./managers/register/about-dialog.mjs";
import { bindRegisterFocus } from "./managers/register/focus.mjs";
import { bindGroupDrawings } from "./managers/scene/group-drawings.mjs";
import { bindEntrance } from "./managers/scene/entrance.mjs";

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
  if (addressedSearch) { q.value = addressedSearch; filter(addressedSearch); }
  function finishOpening() {
    if (addressedSearch && q.value === addressedSearch) finder.scrollIntoView({ block: "start" });
    openFromHash();
    root.classList.add("is-live");
  }
  markCountsLive();
  // The address lands after the browser's own fragment scroll and after fonts have set the row heights.
  const scheduleOpening = () => requestAnimationFrame(() => requestAnimationFrame(finishOpening));
  function landAfterFonts() {
    document.fonts.ready.then(scheduleOpening).catch(error => { console.error("Could not settle the register fonts", error); scheduleOpening(); });
  }
  if (document.readyState === "complete") landAfterFonts();
  else window.addEventListener("load", landAfterFonts, { once: true });
  bindEntrance();
}
