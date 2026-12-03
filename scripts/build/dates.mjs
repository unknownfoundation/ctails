// Format dates as day, short month and year. UTC keeps calendar days independent of the reader’s time zone.
import { E } from './escape.mjs';

const LANG = 'en-US';
const MONTH = new Intl.DateTimeFormat(LANG, { month: 'short', timeZone: 'UTC' });
const SECONDS_PER_MINUTE = 60;
const SECONDS_DIGITS = 2;

const monthOf = (y, m, names) => (names ? names[m - 1] : MONTH.format(Date.UTC(y, m - 1, 1)));
const dmy = (iso, names) => { const [y, m, d] = iso.split('-').map(Number); return `${d} ${monthOf(y, m, names)} ${y}`; };
const my = (iso, names) => { const [y, m] = iso.split('-').map(Number); return `${monthOf(y, m, names)} ${y}`; };
const monthName = (iso, names) => { const [y, m] = iso.split('-').map(Number); return monthOf(y, m, names); };
const time = (iso, names) => `<time datetime="${E(iso)}">${dmy(iso, names)}</time>`;
// a month in its <time>: with its year, or its name alone where the range's other end names the year
const monthTime = (iso, names, { alone = false } = {}) => `<time datetime="${E(iso)}">${alone ? monthName(iso, names) : my(iso, names)}</time>`;
const yearTime = (year) => `<time datetime="${E(String(year))}">${E(String(year))}</time>`;
const clock = (s) => `${Math.floor(s / SECONDS_PER_MINUTE)}:${String(s % SECONDS_PER_MINUTE).padStart(SECONDS_DIGITS, '0')}`;

export { dmy, my, monthName, time, monthTime, yearTime, clock, SECONDS_PER_MINUTE };
