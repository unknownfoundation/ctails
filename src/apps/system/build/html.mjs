// The sheets escape markup and write calendar dates with the family's locale.
import { E } from '../../../../scripts/build/escape.mjs';
import { T } from './locales.mjs';

const MONTH_KEYS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
function dmy(iso) {
  const [year, month, day] = iso.split('-').map(Number);
  return T('date.day', { day, month: T(`month.${MONTH_KEYS[month - 1]}`), year });
}
const time = (iso) => `<time datetime="${E(iso)}">${dmy(iso)}</time>`;

const signed = value => value.startsWith('−') ? T('number.negative', { value: E(value.slice(1)) }) : E(value);

export { E, dmy, signed, time };
