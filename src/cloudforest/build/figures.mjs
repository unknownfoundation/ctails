// Keep the answer clock in the same form as its screen-reader label.
import { clock, SECONDS_PER_MINUTE as MINUTE } from '../../../scripts/build/dates.mjs';

import { T, fillMark } from './locales.mjs';

export function renderClockReading(seconds, { className = '', field, setting } = {}) {
  const key = 'timer.reading';
  const source = setting ? { setting } : field ? { field } : seconds;
  return `<span${className ? ` class="${className}"` : ''} data-label="${key}" ${fillMark({ clock: { clock: source } })}>${T(key, { clock: clock(seconds) })}</span>`;
}

export { MINUTE };

export { tableClock } from '../../apps/cloudforest/lib/table-time.mjs';
