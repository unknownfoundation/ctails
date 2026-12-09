// The date the visitor moves: a range over the window's days, its knob on the line, its plate with the date (the plate
// follows the sun) and, beside it, in a place of its own, the button that brings back the day of the check: it names
// where it leads in words and the day only to a screen reader (the plate's date names the day shown); hidden until the
// page's script shows it.
import { SPAN, WINDOW_START, daysBetween, dmy, nowTime } from '../../../apps/cloudsunset/build/dates.mjs';
import { lab, word } from '../../build/locales.mjs';

function renderDial(checkedOn) {
  const caption = lab('dial.caption', { attrs: ' class="plate-caption" id="dial-caption"' });
  const slide = lab('dial.slide', { attrs: ' class="dial-slide"' });
  const backName = word('dial.back', undefined, { date: dmy(checkedOn) });
  const back = `<button type="button" class="btn btn-quiet dial-back" id="back" aria-label="${backName}" data-label-aria="dial.back" disabled>${lab('dial.checkedDay')}</button>`;
  return `<div class="dial" hidden>
    <input type="range" id="when" min="0" max="${SPAN}" step="1" value="${daysBetween(WINDOW_START, checkedOn)}" aria-labelledby="dial-word" aria-valuetext="${dmy(checkedOn)}" aria-describedby="dial-caption">
    <div class="axis knob-axis" aria-hidden="true"><div class="carrier knob-carrier"><span class="knob"></span></div></div>
    <div class="plate-axis"><div class="plate-carrier"><div class="plate">
      <label class="dial-label" for="when">${lab('dial.date', { attrs: ' class="dial-word vh" id="dial-word"' })} ${nowTime(checkedOn, 'dial-date')}</label>
      ${caption}
      ${slide}
    </div></div>
    ${back}
    </div>
  </div>`;
}

export { renderDial };
