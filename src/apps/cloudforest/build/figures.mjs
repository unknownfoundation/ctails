// Keep score signs and the answer clock in the same forms as their screen-reader labels.
import { clock, SECONDS_PER_MINUTE as MINUTE } from '../../../../scripts/build/dates.mjs';

import { T, fillMark } from './locales.mjs';

function figure(n, signed) {
  const sign = n < 0 ? 'review.sign.loss' : signed && n > 0 ? 'review.sign.gain' : 'review.sign.none';
  return T('review.figure', {sign:T(sign), count:Math.abs(n)});
}
const signedFigure = n => figure(n, true);
const plainFigure = n => figure(n, false);

export function clockReading(seconds, { className = '', field, setting } = {}) {
  const key = 'timer.reading';
  const source = setting ? { setting } : field ? { field } : seconds;
  return `<span${className ? ` class="${className}"` : ''} data-label="${key}" ${fillMark({ clock: { clock: source } })}>${T(key, { clock: clock(seconds) })}</span>`;
}

export { signedFigure, plainFigure, MINUTE };

export { tableClock } from '../lib/table-time.mjs';
