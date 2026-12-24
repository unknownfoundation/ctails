// A held game shows its elapsed time and gives the owl its own pointer target.
import { PAGE_MAIN_ATTRIBUTE } from "../../../../shared/consts/focus.mjs";
import { HOME_PAGE } from "../../../consts/resource-addresses.mjs";
import {
	COVER_HEADING_ID,
	COVER_ID,
	GAME_ELAPSED_CLASS,
	LEAVE_BUTTON_CLASS,
	LEAVE_DIALOG_ID,
	LEAVE_OWL_ID,
	PAUSE_ART_CLASS,
	PAUSE_BUBBLE_CLASS,
	PAUSE_CLOCK_CLASS,
	PAUSE_OWL_CLASS,
	PAUSE_REASON_CLASS,
	PAUSED_END_VALUE,
	PAUSED_RULES_VALUE,
	PAUSED_TOOL_ATTRIBUTE,
} from "../consts/table-markup.mjs";

export const renderEndGameIcon = (use) => use("icon-exit");

export const renderPause = ({
	renderWord,
	renderWordSpan,
	renderDrawing,
	use,
	rulesAddress,
}) => `<div class="cover" id="${COVER_ID}">
  <div class="pause-content" role="dialog" aria-labelledby="${COVER_HEADING_ID}">
    <div class="${PAUSE_ART_CLASS}">
      ${renderDrawing("lantern")}
      <button class="${PAUSE_OWL_CLASS}" data-animated-press type="button" tabindex="-1" aria-label="${renderWord("cover.owl")}">${renderDrawing("owl-asleep")}</button>
      <p class="${PAUSE_BUBBLE_CLASS}" role="status"></p>
    </div>
    <h2 id="${COVER_HEADING_ID}" class="sheet-title" tabindex="-1">${renderWordSpan("timer.paused")}</h2>
    <p class="${PAUSE_CLOCK_CLASS}"><span class="visually-hidden">${renderWordSpan("clock.elapsed")}</span><time class="${GAME_ELAPSED_CLASS}"></time></p>
    <p class="cover-owl"><span class="pause-pointer">${renderWordSpan("cover.tap")}</span><span class="pause-keyboard">${renderWordSpan("cover.keyboard")}</span></p>
    <div class="pause-actions">
      <button class="action-button tool wood" type="button" ${PAUSED_TOOL_ATTRIBUTE}="${PAUSED_END_VALUE}"><span>${renderEndGameIcon(use)}<span class="tool-word" data-label="tool.end">${renderWord("tool.end")}</span></span></button>
      <a class="action-button tool wood" ${PAUSED_TOOL_ATTRIBUTE}="${PAUSED_RULES_VALUE}" href="${rulesAddress}"><span>${use("icon-rules")}<span class="tool-word" data-label="tool.rules">${renderWord("tool.rules")}</span></span></a>
      <button class="action-button tool wood" type="button" data-go="resume"><span>${use("icon-play")}<span class="tool-word" data-label="act.resume">${renderWord("act.resume")}</span></span></button>
    </div>
    <p class="${PAUSE_REASON_CLASS}" data-label="cover.slept" hidden>${renderWord("cover.slept")}</p>
  </div>
</div>
<dialog id="${LEAVE_DIALOG_ID}" class="dialog-sheet dialog-sheet-confirmation leave" role="alertdialog" aria-labelledby="leave-heading" aria-describedby="${LEAVE_OWL_ID}">
  <header class="sheet-head"><h2 id="leave-heading" data-label="leave.title">${renderWord("leave.title")}</h2></header>
  <p id="${LEAVE_OWL_ID}"></p>
  <footer class="dialog-sheet-actions dialog-sheet-actions-natural">
    <button class="action-button quiet-button" type="button" data-go="resume" ${PAGE_MAIN_ATTRIBUTE} autofocus>${renderWordSpan("leave.keep")}</button>
    <button class="action-button quiet-button" type="button" data-go="replay">${renderWordSpan("leave.restart")}</button>
    <a class="action-button ${LEAVE_BUTTON_CLASS}" href="${HOME_PAGE}">${renderWordSpan("common.leave")}</a>
  </footer>
</dialog>
`;
