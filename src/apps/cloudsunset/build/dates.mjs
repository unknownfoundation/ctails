// Time on the page: a day held as its ISO form (YYYY-MM-DD) and counted in UTC, so no local zone moves it; the window
// the line shows, a day written, how soon a day is, the state an entry stands in at a day, and the quarters still ahead.
import { yearTime } from '../../../../scripts/build/dates.mjs';
import { CONFIG } from '../../../cloudsunset/build/config.mjs';
import { CHECKED, ENTRIES, VERSIONS } from './content.mjs';
import { E } from './escape.mjs';
import { lab, months, used, word } from '../../../cloudsunset/build/locales.mjs';
import { share } from '../lib/numbers.mjs';
import { groupOf, stateOn } from '../lib/states.mjs';
import { DAY_ANNOUNCED, DAY_CLOSED, DAY_END, DAY_RENAMED, FIELD_ENDS, KIND_RENAME, STATE_GONE, STATE_RENAMED } from '../../../cloudsunset/chronology/register-vocabulary.mjs';

// where a day stands along the line is written to this many decimals
const PLACE_DIGITS = 4;
// the months of a quarter and of a year
const QUARTER_MONTHS = 3;
const YEAR_MONTHS = 12;
const DECEMBER = 12, LAST_DAY = 31;
const NEAR_DAYS = CONFIG.nearDays, MID_DAYS = CONFIG.midDays;
const WINDOW_MONTHS = CONFIG.windowMonths;
const MONTHS = months();
// a day's ISO form: the length of its year, of its year and month (a group's id), and of the whole
const YEAR_DIGITS = 4, YEAR_MONTH_LENGTH = 7, ISO_LENGTH = 10;
const DAY_MS = 24 * 60 * 60 * 1000;
// a day before every day of the register, for an entry that holds none
const NO_DAY = '';
// how soon an end is: set once it has come, else near, mid or far. The steps that tell a visitor how soon, nearest first,
// are the ones the key under the tiles names.
const SOON_SET = 'set', SOON_NEAR = 'near', SOON_MID = 'mid', SOON_FAR = 'far';
const SOON_STEPS = Object.freeze([SOON_NEAR, SOON_MID, SOON_FAR]);
// the words of the days left to a day, and the class the script finds them by
const DAYS_LEFT = 'days.left', DAYS_LEFT_CLASS = 'days-left';
// the key of the words before a row's date, by the kind of its day
const DATE_KEYS = { [DAY_RENAMED]: 'row.renamed', [DAY_CLOSED]: 'row.since', [DAY_ANNOUNCED]: 'row.announced' };

const parts = (iso) => iso.split('-').map(Number);
const count = (iso) => { const [y, m, d] = parts(iso); return Date.UTC(y, m - 1, d) / DAY_MS; };
const fromCount = (n) => new Date(n * DAY_MS).toISOString().slice(0, ISO_LENGTH);
const dayOf = (y, m, d) => fromCount(Date.UTC(y, m - 1, d) / DAY_MS);
const yearOf = (iso) => Number(iso.slice(0, YEAR_DIGITS));
// the days from one day to another: negative where the other stands before
const daysBetween = (from, to) => count(to) - count(from);
const later = (a, b) => (a > b ? a : b);
const lower = (s) => s.toLowerCase();
const compare = (a, b) => (a < b ? -1 : a > b ? 1 : 0);

// The window of time the line shows: from the day the window's months before the day the register was checked, so
// what ended long ago stands only in Shut down, to the last day of the year of the latest end date the data holds.
const ENDS = [...ENTRIES, ...VERSIONS].map((e) => e.record[FIELD_ENDS]).filter(Boolean).sort(compare);
const WINDOW_START = monthsBefore(CHECKED, WINDOW_MONTHS);
const WINDOW_END = dayOf(yearOf(later(ENDS.at(-1) ?? CHECKED, CHECKED)), DECEMBER, LAST_DAY);
const SPAN = daysBetween(WINDOW_START, WINDOW_END);

// The register uses the family’s day–short month–year order with its own month labels.
function dmy(iso) {
  const [year, month, day] = parts(iso);
  return word('date.day', undefined, { day, month: E(MONTHS[month - 1]), year });
}

function monthYear(iso) {
  const [year, month] = parts(iso);
  return word('date.monthYear', undefined, { month: E(MONTHS[month - 1]), year });
}

function monthTime(iso, alone = false) {
  const month = E(MONTHS[parts(iso)[1] - 1]);
  return `<time datetime="${E(iso)}">${alone ? month : monthYear(iso)}</time>`;
}
// a day of the data in its <time>, naming the field it is (`<product>/<file>#<path>`)
const time = (day, field) => `<time data-field="${E(field)}" datetime="${E(day)}">${dmy(day)}</time>`;
// a day the page shows that the moved day rewrites, in its <time>
const nowTime = (day, cls = '') => `<time${cls ? ` class="${cls}"` : ''} datetime="${day}" data-now>${dmy(day)}</time>`;
// the day some months before a day: the same day of the month, or the month's last where it has fewer days
function monthsBefore(iso, n) {
  const [y, m, d] = parts(iso);
  const total = y * YEAR_MONTHS + (m - 1) - n;
  const year = Math.floor(total / YEAR_MONTHS), month = (total % YEAR_MONTHS) + 1;
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return dayOf(year, month, Math.min(d, lastDay));
}

// where a day stands along the line, 0 at the window's start, 1 at its end
function frac(day) {
  return share(daysBetween(WINDOW_START, day) / SPAN, PLACE_DIGITS);
}

// How soon an end is on a day, the one scale of the page: a row, Next to go, a tile and a plate all take their step
// from here. The page's script holds the same rule in core.js, for the day the dial shows.
function soonOn(day, end) {
  const daysLeft = daysBetween(day, end);
  if (daysLeft <= 0) return SOON_SET;
  if (daysLeft <= NEAR_DAYS) return SOON_NEAR;
  if (daysLeft <= MID_DAYS) return SOON_MID;
  return SOON_FAR;
}

// How soon a period is on a day: the step of the soonest day an entry can end in it, which is the day after the day
// itself once the period has begun, and none once it has ended. The first period reaches back to the day shown, so
// an entry in it is never further than that day after.
function periodSoonOn(period, day) {
  if (period.last <= day) return SOON_SET;
  const dayAfter = fromCount(count(day) + 1);
  return soonOn(day, period.reachesBack ? dayAfter : later(period.first, dayAfter));
}

// the days left to a day, said beside it (the script rewrites it as the day moves); empty once the day has come
function daysLeft(left) {
  if (left <= 0) {
    used.add(DAYS_LEFT);
    return `<span class="${DAYS_LEFT_CLASS}"></span>`;
  }
  return lab(DAYS_LEFT, { attrs: ` class="${DAYS_LEFT_CLASS}"`, count: left });
}

// the group an entry stands in at a day: a rename's own, else its state's
function stateOf(item, day) {
  if (item.kind === KIND_RENAME) return STATE_RENAMED;
  return groupOf(stateOn(item.record, day));
}

// the day a row shows, and what kind of day it is: a retirement's key day as the register gives it, a rename's day
function keyDate(item) {
  if (item.kind === KIND_RENAME) {
    const { day, kind } = item.keyDay;
    return [day, kind];
  }
  return [item.record.key_day, item.record.key_day_kind];
}

// the key of the words before a row's date
function dateKey(kind, state) {
  if (kind === DAY_END) return state === STATE_GONE ? 'status.ended' : 'row.ends';
  const key = DATE_KEYS[kind];
  if (key === undefined) throw new Error(`a row's day is of the kind ${kind}, which has no word`);
  return key;
}

// A range within one year prints the year at its second month.
function monthRange(first, last) {
  const [fy, fm] = parts(first), [ly, lm] = parts(last);
  const end = monthTime(last.slice(0, YEAR_MONTH_LENGTH));
  if (fy === ly && fm === lm) return end;
  return word('date.range', undefined, { first: monthTime(first.slice(0, YEAR_MONTH_LENGTH), fy === ly), last: end });
}

// every calendar quarter of the window, each its first and last day (the first starts with the window)
function quarters() {
  const out = [];
  const [sy, sm] = parts(WINDOW_START);
  let q = dayOf(sy, Math.floor((sm - 1) / QUARTER_MONTHS) * QUARTER_MONTHS + 1, 1);
  while (q <= WINDOW_END) {
    const [y, m] = parts(q);
    const next = dayOf(y + (m > DECEMBER - QUARTER_MONTHS ? 1 : 0), ((m + QUARTER_MONTHS - 1) % DECEMBER) + 1, 1);
    out.push([later(q, WINDOW_START), fromCount(count(next) - 1)]);
    q = next;
  }
  return out;
}

// The calendar quarters still ahead at the day of the check.
// Fixed at build: when time is moved, a group only recounts, takes the step its day gives it, or goes when its last
// day has passed.
function aheadGroups(checkedOn) {
  let ahead = quarters().filter((q) => q[1] > checkedOn);
  // With no period ahead, keep the last day as the destination for rows reopened by a rewind.
  if (!ahead.length) ahead = [[WINDOW_END, WINDOW_END]];
  return ahead.map(([first, last], i) => {
    const shownFirst = i === 0 && checkedOn < last ? checkedOn : first;
    return { id: `ends-${shownFirst.slice(0, YEAR_MONTH_LENGTH)}`, first, last,
      label: monthRange(shownFirst, last), reachesBack: i === 0 };
  });
}

// an entry's name as it sorts: a rename by its old name
const sortName = (item) => lower(item.kind === KIND_RENAME ? item.record.old_name : item.record.name);

// newest first by the day a row shows, a name's order among the same day; an entry without a day last
function newestFirst(items) {
  const byName = [...items].sort((a, b) => compare(sortName(a), sortName(b)));
  return byName.sort((a, b) => compare(keyDate(b)[0] ?? NO_DAY, keyDate(a)[0] ?? NO_DAY));
}

export {
  MONTHS, SOON_STEPS, SPAN, WINDOW_END, WINDOW_START, aheadGroups, compare, dateKey, daysBetween, daysLeft, dmy, frac,
  keyDate, monthRange, monthYear, newestFirst, nowTime, periodSoonOn, quarters, soonOn, sortName, stateOf, time,
  yearOf, yearTime,
};
