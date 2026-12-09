// The card an entry's row opens to: what it is (its area, its scope, its line, its days), what AWS says of it (its note,
// its page, what supports it, its guide, the announcement it is sourced from) and its way to its card in Cloud Soup.
import { CATEGORY_SET, CATEGORY_WORDS, DATE_FIELDS, DAY_ANNOUNCED, DAY_FIELD, FIELD_ANNOUNCEMENT, FIELD_ANNOUNCEMENT_READ_ON, FIELD_GUIDE, FIELD_LISTED_ON, FIELD_PAGE, FIELD_PAGE_ROLE, FIELD_REPLACEMENT, FIELD_REPLACEMENT_STATUS, FIELD_RELATED_ANNOUNCEMENT, FIELD_SUPPORT_PAGE, STATE_WORDS, KIND_ENTRY, KIND_RENAME, KIND_VERSION, PAGE_ROLE_LABELS, REPLACEMENT_NONE, STANDS_ON_ANNOUNCEMENT, STATE_RENAMED } from '../../../../cloudsunset/chronology/register-vocabulary.mjs';
import { renderWebSearch } from '../../../../shared/views/sources/web-search-link.mjs';
import { sourcePageAddress } from '../../../../shared/views/sources/source-links.mjs';
import { dateKey, dmy, keyDate, time } from '../../build/dates.mjs';
import { E } from '../../build/escape.mjs';
import { namedSource } from '../../../../cloudsunset/views/register/entry-sources.mjs';
import { lab, raw } from '../../../../cloudsunset/build/locales.mjs';

// the closed set of a rename's category, as the reader names it
const RENAME_CATEGORY_SET = 'cloudsunset/register#renames[].category';
const SERVICE_SCOPE = 'service';
// the field of a row that holds its name, for the words a screen reader hears after a link
const NAME_FIELD = { [KIND_ENTRY]: 'name', [KIND_VERSION]: 'name', [KIND_RENAME]: 'old_name' };

// the word of the link to the page a retirement stands on: its role in the register names it; a rename's page is always
// documentation, the register gives a rename no role
function pageLabelOf(item) {
  if (item.kind === KIND_RENAME) return PAGE_ROLE_LABELS.documentation;
  const role = item.record[FIELD_PAGE_ROLE];
  if (!Object.hasOwn(PAGE_ROLE_LABELS, role)) throw new Error(`${item.id}: page_role ${role} is not one of ${Object.keys(PAGE_ROLE_LABELS).join(', ')}`);
  return PAGE_ROLE_LABELS[role];
}

// the links of an entry, in the one order of every entry: its card, the page its fact stands on, what supports it (a
// lifecycle list, a support policy or schedule), its guide, the announcement it is sourced from, and further reading
// last; each under the name of what its page is, an address shown once under its first name, and no name twice
function renderLinks(item, state) {
  const { record } = item;
  const nameField = NAME_FIELD[item.kind];
  const name = record[nameField];
  const ref = `${item.ref}.${nameField}`;
  const standsOn = record.stands_on === STANDS_ON_ANNOUNCEMENT;
  if (standsOn) raw('card.announcementReadOn');
  const readOn = record[FIELD_ANNOUNCEMENT_READ_ON];
  const page = record[FIELD_PAGE];
  const sources = [
    { address: item.card, label: 'source.cloudSoup' },
    { address: page, label: page ? pageLabelOf(item) : null },
    { address: record[FIELD_LISTED_ON], label: 'source.lifecycleList' },
    { address: record[FIELD_SUPPORT_PAGE], label: 'source.supportPolicyOrSchedule' },
    { address: record[FIELD_GUIDE], label: 'source.migrationGuide' },
    { address: record[FIELD_ANNOUNCEMENT], label: 'source.awsAnnouncement', standsOn: standsOn ? record.stands_on : undefined, readOn },
    { address: record[FIELD_RELATED_ANNOUNCEMENT], label: 'source.furtherReading' },
  ];
  const addresses = new Set();
  const labels = new Set();
  const chips = [];
  for (const { address, label, standsOn: basis, readOn: day } of sources) {
    if (!address) continue;
    const destination = sourcePageAddress(address);
    if (addresses.has(destination)) continue;
    if (labels.has(label)) throw new Error(`${item.id}: two links carry the word ${label}`);
    addresses.add(destination);
    labels.add(label);
    const chip = namedSource({ address, label, name, ref, standsOn: basis });
    // a block of its own: words in a phrasing element beside the chip would make the law of targets read it as a link in running text
    const readDay = day ? lab('card.announcementReadOn', { tag: 'div', fill: { date: time(day, `${item.ref}.${FIELD_ANNOUNCEMENT_READ_ON}`) },
      sources: { date: { day: { field: `${item.ref}.${FIELD_ANNOUNCEMENT_READ_ON}` } } } }) : '';
    chips.push(`<li>${chip}${readDay}</li>`);
  }
  const [day, dayKind] = keyDate(item);
  const rename = item.kind === KIND_RENAME;
  const replacement = rename ? STATE_RENAMED : record[FIELD_REPLACEMENT_STATUS];
  const status = raw(STATE_WORDS[state]);
  const shownState = day && dayKind !== DAY_ANNOUNCED ? raw(dateKey(dayKind, state)) + ' ' + dmy(day) : status;
  const nextName = rename ? record.new_name : record[FIELD_REPLACEMENT];
  const destination = nextName ? raw('row.arrow') + ' ' + nextName :
    replacement === REPLACEMENT_NONE ? raw('row.noReplacement') : '';
  const webSearch = renderWebSearch({ subject: { type: 'entry', kind: item.kind, moment: state, replacement,
    service: name, state: shownState, destination }, word: raw, escape: E, nameRef: ref });
  if (webSearch) chips.push(`<li>${webSearch}</li>`);
  return chips.length ? '<ul class="source-links">' + chips.join('') + '</ul>' : '';
}

// the days the record holds that its row does not show: the row names one day, so the card never says it again, and a day
// the record lacks is not listed (the group the row stands in says what the register does not know)
function renderDays(item) {
  const [, shownKind] = keyDate(item);
  const cells = DATE_FIELDS.filter(([field]) => field !== DAY_FIELD[shownKind] && item.record[field])
    .map(([field, key]) => `<div>${lab(key, { tag: 'dt' })}<dd>${time(item.record[field], `${item.ref}.${field}`)}</dd></div>`);
  return cells.length ? '<dl class="card-days">' + cells.join('') + '</dl>' : '';
}

// Feature and region cards show a scope tag. A service or a version is identified by its place in the register.
function renderFacts(item) {
  const { category } = item.record;
  const facts = [];
  if (category !== null) {
    const set = item.kind === KIND_RENAME ? RENAME_CATEGORY_SET : CATEGORY_SET;
    facts.push(lab(CATEGORY_WORDS[category], { attrs: ` data-closed-set="${set}" data-closed-value="${E(category)}"` }));
  }
  const { scope } = item.record;
  const tag = `scope.${scope}`;
  if (item.kind === KIND_ENTRY && scope !== SERVICE_SCOPE) {
    facts.push(lab(tag, { attrs: ` class="scope-tag" data-closed-set="cloudsunset/register#retirements[].scope" data-closed-value="${E(scope)}"` }));
  }
  return facts.length ? `<p class="card-facts">${facts.join('')}</p>` : '';
}

// the card whole: the open card repeats neither the head's line Move to nor the state its group already names
function renderCard(item, state) {
  const { record } = item;
  let body = renderFacts(item);
  if (record.summary !== null) body += `<p class="card-what" data-field="${E(item.ref)}.summary">${E(record.summary)}</p>`;
  body += renderDays(item);
  if (item.note) body += `<p class="card-note" data-field="${E(item.note.source.field)}">${E(item.note.text)}</p>`;
  if (item.oldNameNowNames) {
    const { name, field } = item.oldNameNowNames;
    body += lab('card.oldNameNowNames', { tag: 'p', attrs: ' class="card-note"', fill: { name: E(name) }, sources: { name: { field } } });
  }
  return body + renderLinks(item, state);
}

export { renderCard };
