// The date the visitor moves: a range over the window's days, its knob on the line, its plate with the date (the plate
// follows the sun) and, beside it, in a place of its own, the button that brings back the day of the check: it names
// where it leads in words and the day only to a screen reader (the plate's date names the day shown); hidden until the
// page's script shows it.
import { DIAL_BACK_ID, DIAL_INPUT_ID } from "../consts/register-selectors.mjs";

const renderDateDial = (
	{ index, span, dayText, date },
	{ renderLabelledWord, renderWord },
) => {
	const caption = renderLabelledWord("dial.caption", {
		attrs: ' class="plate-caption" id="dial-caption"',
	});
	const slide = renderLabelledWord("dial.slide", {
		attrs: ' class="dial-slide"',
	});
	const backName = renderWord("dial.back", undefined, {
		date: dayText,
	});
	const back = `<button type="button" class="action-button quiet-button dial-back" id="${DIAL_BACK_ID}" aria-label="${backName}" data-label-aria="dial.back" disabled>${renderLabelledWord("dial.checkedDay")}</button>`;
	return `<div class="dial" hidden>
    <input type="range" id="${DIAL_INPUT_ID}" min="0" max="${span}" step="1" value="${index}" aria-labelledby="dial-word" aria-valuetext="${dayText}" aria-describedby="dial-caption">
    <div class="axis knob-axis" aria-hidden="true"><div class="carrier knob-carrier"><span class="knob"></span></div></div>
    <div class="plate-axis"><div class="plate-carrier"><div class="plate">
      <label class="dial-label" for="${DIAL_INPUT_ID}">${renderLabelledWord("dial.date", { attrs: ' class="dial-word visually-hidden" id="dial-word"' })} ${date()}</label>
      ${caption}
      ${slide}
    </div></div>
    ${back}
    </div>
  </div>`;
};

export { renderDateDial };
