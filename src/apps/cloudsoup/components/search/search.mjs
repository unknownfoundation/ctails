// The search: its field with the magnifier and the word inside, the count of what it found, the empty state (an empty
// shelf and a snail with three speed stripes), and the names AWS lists that have no card.
import { E, field, makeDomId } from '../../build/html.mjs';
import { L, T } from '../../build/locales.mjs';
import { namedSource, sunsetSource } from '../../build/sources.mjs';
import { HOME_PAGE, SUNSET_PAGE, addressFrom } from '../../build/paths.mjs';
import { AREAS, UNCOVERED } from '../../build/content.mjs';
import { drawing } from '../../build/drawings.mjs';

import { areaCycle } from '../../build/plates.mjs';
import { NAME_ORDER, STATUS_WORD } from '../../consts/content.mjs';
import { svcRow } from '../overview/overview.mjs';
import { statusMark } from '../service-icon/service-icon.mjs';

const SNAIL = () => drawing('snail', { label: T('search.emptyArt') });

// What the data states of a replacement (the export's `replacement_status`): one named, one stated to be none, or one
// the register has not recorded, of which nothing is said.
const REPLACEMENT_NAMED = 'named';
const REPLACEMENT_NONE = 'none-named';
const REPLACEMENT_NOT_RECORDED = 'not-recorded';
// The family's word for the page an entry stands on, by the role the export gives that page. A role without a word
// stops the build: naming the page "AWS page" would say what the data does not.
const PAGE_ROLE_WORDS = Object.freeze({ documentation: 'source.awsPage', 'lifecycle-list': 'source.lifecycleList' });
const LIFECYCLE_LIST_WORD = PAGE_ROLE_WORDS['lifecycle-list'];
const ANNOUNCEMENT_WORD = 'source.awsAnnouncement';

function replacementOf(entry, value) {
  switch (entry.replacement_status) {
    case REPLACEMENT_NAMED:
      if (entry.replacement === null) throw new Error(`search: ${entry.id} names a replacement and holds none`);
      return ` <span class="repl">${drawing('arrow')}<span>${L('row.moveTo', { attrs: ' class="vh"' })} ${field(value('replacement'))}</span></span>`;
    case REPLACEMENT_NONE: return ` <span class="repl">${L('row.noReplacement')}</span>`;
    case REPLACEMENT_NOT_RECORDED: return '';
    default: throw new Error(`search: ${entry.id} has the replacement status ${entry.replacement_status}`);
  }
}

// the one AWS page an entry stands on, named by its role: its page, else the list that names it, else its announcement
function sourceOf(entry, options) {
  if (entry.page) {
    if (!Object.hasOwn(PAGE_ROLE_WORDS, entry.page_role)) throw new Error(`search: ${entry.id} has a page of the role ${entry.page_role}, which no word names`);
    return namedSource(entry.page, PAGE_ROLE_WORDS[entry.page_role], options);
  }
  if (entry.listed_on) return namedSource(entry.listed_on, LIFECYCLE_LIST_WORD, options);
  return entry.announcement ? namedSource(entry.announcement, ANNOUNCEMENT_WORD, options) : '';
}

// The search (system: label + .field > input + .clear; .found counts in words; .empty the kit's). a magnifier
// and the word inside the field (its placeholder), the label kept for a screen reader.
// The search part gathers cards from the area index and the whole services that retire, which have an entry on Cloud
// Sunset and no card: a quiet line that says so, never a card's row.
function noCard(entry) {
  const value = key => ({ text: entry[key], ref: entry.refs[key] });
  const sentence = L('search.noCard', {
    fill: { name: field(value('name'), { attrs: ' class="nc-name"' }), summary: field(value('summary')) },
    sources: { name: { field: value('name').ref }, summary: { field: value('summary').ref } },
  });
  const status = statusMark({ word: STATUS_WORD[entry.status], value: entry.status, set: 'cloudsunset/register#retirements[].status' });
  const options = { name: value('name') };
  const sunset = sunsetSource(addressFrom(HOME_PAGE, SUNSET_PAGE, entry.id), options.name);
  return `<li><p class="nocard">${sentence} ${status}${replacementOf(entry, value)}<span class="source-links">${sourceOf(entry, options)}${sunset}</span></p></li>`;
}

function searchIndex(areas = AREAS, uncovered = UNCOVERED) {
  const groups = areas.map(area => ({
    id: area.id, headingId: makeDomId('results-' + area.id), name: { text: area.name.text, ref: area.name.ref }, cycle: areaCycle(area.id),
    cards: [...area.services].sort((a, b) => NAME_ORDER.compare(a.name.text, b.name.text)).map(card => ({
      status: card.notes[0]?.status.value ?? null,
      names: [card.name.text, card.shortName.text, ...card.formerNames.map(name => name.text)].join(' ').toLowerCase(),
      definition: (card.definitions[0]?.claim?.text ?? '').toLowerCase(),
      html: svcRow(card, area, HOME_PAGE, { isSearchResult: true }),
    })),
  }));
  return { areas: groups, uncovered: uncovered.map(entry => ({ name: entry.name.toLowerCase(), html: noCard(entry) })) };
}

// the search of the page at `at`
const searchBlock = (at, area) => `<div class="soup-search" id="search" hidden>
<form class="find" role="search" action="#"><label class="find-l vh" for="find" data-label="search.label">${T('search.label')}</label><div class="field"><span class="find-mag">${drawing('magnifier')}</span><input id="find" type="search" autocomplete="off" spellcheck="false" placeholder="${T('search.label')}"><button class="clear" id="find-clear" type="button" aria-label="${T('search.clear')}" data-label-aria="search.clear" hidden><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div><button class="close pr" id="search-close" type="button"><span class="pr-face" data-label="common.close">${T('common.close')}</span></button></form>
<p class="vh" id="search-status" role="status" aria-atomic="true"></p>
<div class="drop" id="drop" data-part="search-index" data-part-state="idle" data-loader="${E(addressFrom(at, 'family/features/loader.js'))}" data-area="${E(area?.id ?? '')}" data-home="${E(addressFrom(at, HOME_PAGE))}" data-base="${E(addressFrom(at, 'cloudsoup/parts/parts.js').replace(/[^/]+$/, ''))}"><p class="found" id="found" aria-hidden="true" data-words="${T('search.found')}"></p><div class="res-areas" id="results"></div><p role="status" class="search-loading" hidden>${L('search.loading')}</p><button type="button" class="pr search-retry" hidden><span class="pr-face">${L('search.retry')}</span></button>
<div class="empty" id="empty" aria-hidden="true" hidden>${SNAIL()}<p class="empty-head" data-label="search.emptyHead">${T('search.emptyHead')}</p><p id="empty-word" data-words="${T('search.noMatch')}"></p></div>
<ul class="no-cards" id="no-cards" hidden></ul></div>
</div>`;

export { searchBlock, searchIndex };
