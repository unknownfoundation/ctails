// A day shown, at once while it is held: the sky (the sun's place, how much of the dated list is still ahead, the
// night), the date, the tiles and the quarters' plates, Next to go, and the days left and the word of every row's
// date, each with the step of how soon it is on that day. moveTo() shows a day and settles the list on it.
import { projectDay } from "./day-projection.mjs";
import { updateRetirementQuestions } from "../../views/register/web-search.mjs";
import { nextNone, countSet, nowTexts } from "./count-index.mjs";
import { words, firstLabel, checkedIndex, root, span, format, isoOf, input, backButton } from "../../chronology/core.mjs";
import { setCount } from "./counts.mjs";
import { clampLinePosition } from "../../chronology/calendar.mjs";
import { settleList } from "./settle-register.mjs";

const SHARE_DIGITS = 4;

// the share and its root are written to this many decimals, the night to NIGHT_DIGITS
const NIGHT_DIGITS = 3;

const NIGHT_MARK = 0.5;

// from this much night on, the page is dressed for the night (data-night)
export function show(index) {
  const model = projectDay(index);
  for (const { binding: d, daysText, urgency, labelText, labelKey, isVisible } of model.annotations) {
    if (d.days) d.days.textContent = daysText;
    d.el.dataset.soon = urgency;
    if (d.label) {
      d.label.textContent = labelText;
      d.label.dataset.label = labelKey;
    }
    if (d.isNext) d.el.hidden = !isVisible;
  }
  updateRetirementQuestions(index);
  nextNone.hidden = model.nextCount > 0;

  for (const { binding: c, passed, count, urgency } of model.tiles) {
    c.el.toggleAttribute("data-passed", passed);
    c.el.dataset.soon = urgency;
    c.verb.textContent = passed ? words.periodEnded : words.periodEnds;
    c.verb.dataset.label = passed ? words.keys.periodEnded : words.keys.periodEnds;
    setCount(c.n, count);
    if (c.g.i === 0) firstLabel(c.when, Math.min(index, checkedIndex), c.g.last, c.ownWhen);
  }
  for (const c of countSet) setCount(c, model.gone);
  for (const { binding: plate, urgency } of model.plateUrgencies) plate.el.dataset.soon = urgency;

  const { share, rise, night } = model.scene;
  root.style.setProperty("--now-t", clampLinePosition(index, span).toFixed(SHARE_DIGITS));
  root.style.setProperty("--share", share.toFixed(SHARE_DIGITS));
  root.style.setProperty("--rise-f", rise.toFixed(SHARE_DIGITS));
  root.style.setProperty("--night", night.toFixed(NIGHT_DIGITS));
  root.toggleAttribute("data-dark", model.ahead === 0);
  root.toggleAttribute("data-night", night >= NIGHT_MARK);

  const text = format(index);
  const day = isoOf(index);
  for (const t of nowTexts) {
    t.textContent = text;
    t.dateTime = day;
    if (t.parentElement.dataset.label === "tile.by") t.parentElement.dataset.labelFill = JSON.stringify({ date: { day } });
  }
  root.toggleAttribute("data-moved", index !== checkedIndex);
  input.setAttribute("aria-valuetext", text);
  backButton.disabled = index === checkedIndex;
}

export function moveTo(index) { input.value = String(index); show(index); settleList(index); }
