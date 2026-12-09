// The groups of the list: each group's head (its drawing, its plate, what its state means), its sub-groups (the
// quarters ahead, the years of what has ended, the years since no new customers, the versions ahead and those that
// ended, by year), and at the head of the versions AWS's full schedules.
import { FIELD_ENDS, PRODUCT, REGISTER_FILE } from '../../chronology/register-vocabulary.mjs';
import { SCHEDULES } from '../../../apps/cloudsunset/build/content.mjs';
import { monthRange, periodSoonOn, soonOn, yearTime } from '../../../apps/cloudsunset/build/dates.mjs';
import { namedSource } from './entry-sources.mjs';
import { lab } from '../../build/locales.mjs';

const STRONG = ' class="plate-strong"';
// a sub-group with nothing under it at the day shown stands in the page, out of sight, for the moved day to fill
const EMPTY = ' data-notime';

const endOf = (item) => item.record[FIELD_ENDS];

// A group's head is a plate in the group's own quiet tone, with its words; its drawing plays its state once when it
// comes into view and ends on its still form.
function groupHead(groupId, titleKey, meaningKey, art, extra = '') {
  const title = lab(titleKey, { attrs: ' class="plate-words"' });
  const meaning = lab(meaningKey, { tag: 'p', attrs: ' class="sec-meaning"' });
  return `<header class="sec-head">${art}`
    + `<h2 class="gplate is-quiet" id="${groupId}-title">${title}</h2>${meaning}${extra}</header>`;
}

// Schedule links keep the order of the generated list.
function renderSchedules() {
  if (!SCHEDULES.length) return '';
  const items = SCHEDULES.map(({ id, address, name }) => {
    const ref = `${PRODUCT}/${REGISTER_FILE}#schedules[id=${id}].name`;
    return `<li>${namedSource({ address, name, ref })}</li>`;
  }).join('');
  return `<div class="sec-lists">${lab('schedules.intro', { tag: 'p' })}<ul>${items}</ul></div>`;
}

// The quarters ahead, each its plate in the colour of its tile, so a press on a tile lands on its look-alike; the plate
// counts its rows as every other group's plate does, and the day's script recounts it. Every quarter stands in the page:
// one with nothing in it at the day, out of sight.
function renderQuarters(standing, rows, checkedOn) {
  const parts = [];
  for (const g of standing.groups) {
    const items = standing.entriesIn(g.id);
    const strong = lab('group.ends', { attrs: STRONG });
    parts.push(`<section class="sub" id="${g.id}" data-last="${g.last}" data-soon="${periodSoonOn(g, checkedOn)}"${items.length ? '' : EMPTY}>`
      + `<h3 class="gplate" id="${g.id}-t"><span class="sub-n plate-n" data-count="rows">${items.length}</span> `
      + `<span class="plate-words">${strong} <span class="sub-when">${g.label}</span></span></h3>`
      + `${rows(items)}</section>`);
  }
  return parts.join('');
}

// Each ended year folds to one line so the register stays short with its entries closed.
function renderEndedYear(id, year, entries, rows, { versions = false } = {}) {
  const attributes = versions ? ` data-year="${year}"${entries.length ? '' : EMPTY}` : '';
  return `<section class="sub${versions ? ' is-past' : ''}" id="${id}"${attributes}>`
    + `<h3 class="vh" aria-labelledby="${id}-t"></h3><details class="year">`
    + `<summary class="gplate is-night"><span class="year-label" id="${id}-t"><span class="sub-n plate-n" data-count="rows">${entries.length}</span> `
    + `<span class="plate-words">${lab('group.ended', { attrs: STRONG })} ${yearTime(year)}</span></span>`
    + '<span class="group-knob" aria-hidden="true"></span></summary>'
    + `${rows(entries)}</details></section>`;
}

function renderYears(standing, rows) {
  return standing.years.map((year) => {
    const id = `gone-${year}`;
    return renderEndedYear(id, year, standing.entriesIn(id), rows);
  }).join('');
}

// No new customers, by the year the change took effect; the entries without that day stand last, in one sub-group
// that says so.
function renderSince(standing, rows) {
  const parts = [];
  for (const y of [...standing.sinceYears, null]) {
    const sid = y ? `since-${y}` : 'since-unknown';
    const items = standing.entriesIn(sid);
    if (!items.length) continue;
    const words = y ? `${lab('group.since', { attrs: STRONG })} ${yearTime(y)}` : lab('group.sinceUnknown', { attrs: STRONG });
    parts.push(`<section class="sub" id="${sid}">`
      + `<h3 class="gplate is-quiet" id="${sid}-t"><span class="sub-n plate-n" data-count="rows">${items.length}</span> `
      + `<span class="plate-words">${words}</span></h3>${rows(items)}</section>`);
  }
  return parts.join('');
}

// Version deadlines: every version the data holds. Those still ahead first, soonest first, under one plate of their
// months in the tone of the soonest; or, with none ahead, Next to go's own line in their place. Then those already
// past, newest first, a night plate a year, as Shut down draws them; every year a version ends in stands in the page,
// out of sight while it holds none, for the moved day to fill.
function renderVersions(standing, rows, checkedOn) {
  const ahead = standing.versionsIn('versions-ahead');
  const range = ahead.length ? monthRange(endOf(ahead[0]), endOf(ahead.at(-1))) : '';
  const tone = soonOn(checkedOn, ahead.length ? endOf(ahead[0]) : checkedOn);
  const strong = lab('group.ends', { attrs: STRONG });
  let out = `<section class="sub" id="versions-ahead" data-soon="${tone}"${ahead.length ? '' : EMPTY}>`
    + `<h3 class="gplate" id="versions-ahead-t"><span class="sub-n plate-n" data-count="rows">${ahead.length}</span> `
    + `<span class="plate-words">${strong} <span class="sub-when">${range}</span></span></h3>${rows(ahead)}</section>`;
  out += `<section class="sub" id="versions-none"${ahead.length ? EMPTY : ''}>`
    + `<p class="gplate is-quiet" id="versions-none-t">${lab('next.none', { attrs: ' class="plate-words"' })}</p></section>`;
  for (const year of standing.versionYears) {
    const id = `versions-gone-${year}`;
    out += renderEndedYear(id, year, standing.versionsIn(id), rows, { versions: true });
  }
  const undated = standing.versionsIn('versions-undated');
  if (undated.length) {
    out += '<section class="sub" id="versions-undated">'
      + `<h3 class="gplate is-quiet" id="versions-undated-t"><span class="sub-n plate-n" data-count="rows">${undated.length}</span> `
      + `${lab('group.noEndDate', { attrs: ' class="plate-words"' })}</h3>${rows(undated)}</section>`;
  }
  return out;
}

export { groupHead, renderQuarters, renderSchedules, renderSince, renderVersions, renderYears };
