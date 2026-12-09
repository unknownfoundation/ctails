// The line's scale: a tick a quarter, the years named, the window's two ends named, each a <time>.
import { monthYear, WINDOW_END, WINDOW_START, frac, quarters, yearOf } from '../../../apps/cloudsunset/build/dates.mjs';
import { E } from '../../../apps/cloudsunset/build/escape.mjs';

const JANUARY = 1;
// a day's month in its ISO form (YYYY-MM-DD), and the length of its year and month
const MONTH_AT = 5, MONTH_END = 7, YEAR_MONTH_LENGTH = 7;

const monthOf = (iso) => Number(iso.slice(MONTH_AT, MONTH_END));
// an end of the window: its month, in a <time> that carries the scale's class
const end = (day, cls) => {
  const month = day.slice(0, YEAR_MONTH_LENGTH);
  return `<time class="ruler-end ${cls}" datetime="${E(month)}">${monthYear(month)}</time>`;
};

function renderRuler() {
  const marks = [];
  for (const [first] of quarters()) {
    if (first === WINDOW_START) continue;
    const isYear = monthOf(first) === JANUARY;
    const label = isYear ? `<time class="tick-label" datetime="${yearOf(first)}">${yearOf(first)}</time>` : '';
    marks.push(`<li class="tick${isYear ? ' is-year' : ''}" style="--t:${frac(first)}">${label}</li>`);
  }
  return `<div class="ruler" aria-hidden="true">${end(WINDOW_START, 'is-start')}`
    + `<ol class="ticks">${marks.join('')}</ol>`
    + `${end(WINDOW_END, 'is-end')}</div>`;
}

export { renderRuler };
