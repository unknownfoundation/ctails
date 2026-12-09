// The register at a day: where each entry stands (ahead, ended, without an end date, renamed), the quarters ahead and
// what each holds, the years of what has ended, the versions ahead and those that ended, by year, and how much of the
// dated list is still ahead.
import { CONFIG } from '../../../cloudsunset/build/config.mjs';
import { CHECKED, ENTRIES, RENAMES, VERSIONS } from './content.mjs';
import { WINDOW_START, aheadGroups, daysBetween, keyDate, newestFirst, sortName, yearOf } from './dates.mjs';
import { share, written } from '../lib/numbers.mjs';
import { warn } from './problems.mjs';
import { registerOnDay } from '../../../cloudsunset/chronology/register-day.mjs';
import { stateOn } from '../lib/states.mjs';
import { FIELD_CLOSED, FIELD_ENDS } from '../../../cloudsunset/chronology/register-vocabulary.mjs';

// the share of dated entries still ahead below which night begins to fall
const NIGHT_SHARE = CONFIG.nightShare;
// the share, its root and the night are written to the page to these many decimals
const SHARE_DIGITS = 4, NIGHT_DIGITS = 3;

const endOf = (item) => item.record[FIELD_ENDS];
const newestYears = (years) => [...new Set(years)].sort((a, b) => b - a);

function registerDates(item) {
  const end = endOf(item);
  const [keyDay] = keyDate(item);
  const closed = item.record[FIELD_CLOSED];
  return { id: item.id, name: sortName(item), end: end ? daysBetween(WINDOW_START, end) : null,
    endYear: end ? yearOf(end) : null, sortDay: keyDay ? daysBetween(WINDOW_START, keyDay) : null,
    closedYear: closed ? yearOf(closed) : null };
}

// On the day the register was checked, the page's state of each retirement is the register's own status: where they
// part, the page would say what the register does not.
function checkStates() {
  for (const item of [...ENTRIES, ...VERSIONS]) {
    const state = stateOn(item.record, CHECKED);
    if (state !== item.record.status) warn(`Register entry or version ${item.id}: recorded status ${item.record.status} on ${CHECKED}, computed status ${state}`);
  }
}

// every list the page draws at the day of the check, and the counts it shows
function stand(checkedOn) {
  checkStates();
  const groups = aheadGroups(checkedOn);
  const periods = groups.map(({ id, first, last }) => ({
    id, first: daysBetween(WINDOW_START, first), last: daysBetween(WINDOW_START, last),
  }));
  const day = daysBetween(WINDOW_START, checkedOn);
  const selected = registerOnDay({
    entries: ENTRIES.map(registerDates), versions: VERSIONS.map(registerDates), periods,
    checkedDay: day, day, nextLimit: CONFIG.nextShown,
  });
  const items = new Map([...ENTRIES, ...VERSIONS].map(item => [item.id, item]));
  const entriesIn = (group) => selected.entriesByGroup.get(group)?.map(id => items.get(id)) ?? [];
  const versionsIn = (group) => selected.versionsByGroup.get(group).map(id => items.get(id));
  const dated = selected.datedIds.map(id => items.get(id));
  const datedEnds = dated.map(endOf);
  const aheadCount = datedEnds.filter(end => end > checkedOn).length;
  const years = newestYears(datedEnds.filter(end => end <= checkedOn).map(yearOf));
  const versionYears = newestYears(VERSIONS.map(endOf).filter(Boolean).map(yearOf));
  const sinceYears = newestYears(ENTRIES.filter(e => !endOf(e) && e.record[FIELD_CLOSED]).map(e => yearOf(e.record[FIELD_CLOSED])));
  const undatedCount = [...sinceYears, 'unknown'].reduce((total, year) => total + entriesIn(`since-${year}`).length, 0);
  const counts = selected.periodCounts;
  if ([...counts.values()].reduce((a, n) => a + n, 0) !== aheadCount) warn('an entry ahead stands outside every quarter');
  const part = datedEnds.length ? aheadCount / datedEnds.length : 0;
  return {
    aheadCount, goneCount: dated.length - aheadCount, undatedCount, renamed: newestFirst(RENAMES),
    groups, counts, datedEnds, years, versionYears, sinceYears, entriesIn, versionsIn,
    next: { dated, shown: new Set(selected.nextIds) },
    share: datedEnds.length ? written(part, SHARE_DIGITS) : '0',
    rise: written(Math.sqrt(part), SHARE_DIGITS),
    night: share((NIGHT_SHARE - part) / NIGHT_SHARE, NIGHT_DIGITS),
  };
}

export { stand };
