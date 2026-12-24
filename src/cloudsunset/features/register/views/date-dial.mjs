// The date the visitor moves: a range over the window's days, its knob on the line, its plate with the date (the plate
// follows the sun) and, beside it, in a place of its own, the button that brings back the day of the check: it names
// where it leads in words and the day only to a screen reader (the plate's date names the day shown); hidden until the
// page's script shows it.
import {
	WINDOW_SPAN_DAYS,
	WINDOW_START,
} from "../../../pages/register-model.mjs";
import { countDaysBetween } from "../../../engine/calendar.mjs";
import { formatDayMonthYear, renderRewritableDay } from "./date-text.mjs";
import { renderLabelledWord, renderWord } from "../../../pages/locales.mjs";

function renderDateDial(checkedOn) {
	const caption = renderLabelledWord("dial.caption", {
		attrs: ' class="plate-caption" id="dial-caption"',
	});
	const slide = renderLabelledWord("dial.slide", {
		attrs: ' class="dial-slide"',
	});
	const backName = renderWord("dial.back", undefined, {
		date: formatDayMonthYear(checkedOn),
	});
	const back = `<button type="button" class="action-button quiet-button dial-back" id="back" aria-label="${backName}" data-label-aria="dial.back" disabled>${renderLabelledWord("dial.checkedDay")}</button>`;
	return `<div class="dial" hidden>
    <input type="range" id="when" min="0" max="${WINDOW_SPAN_DAYS}" step="1" value="${countDaysBetween(WINDOW_START, checkedOn)}" aria-labelledby="dial-word" aria-valuetext="${formatDayMonthYear(checkedOn)}" aria-describedby="dial-caption">
    <div class="axis knob-axis" aria-hidden="true"><div class="carrier knob-carrier"><span class="knob"></span></div></div>
    <div class="plate-axis"><div class="plate-carrier"><div class="plate">
      <label class="dial-label" for="when">${renderLabelledWord("dial.date", { attrs: ' class="dial-word visually-hidden" id="dial-word"' })} ${renderRewritableDay(checkedOn, "dial-date")}</label>
      ${caption}
      ${slide}
    </div></div>
    ${back}
    </div>
  </div>`;
}

export { renderDateDial };
