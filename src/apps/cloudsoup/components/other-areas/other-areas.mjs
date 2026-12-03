// The area pages that are no overview of groups: an area of brief cards (a plate, then a row a card
// that opens to its definition), the page of terms (a plate, then a row a term, grouped by area as the
// search groups its results), and an area the data names with no card (its plate, the empty shelf, one sentence).
import { E, field, makeDomId } from '../../build/html.mjs';
import { L, T, listOf } from '../../build/locales.mjs';
import { AREAS } from '../../build/content.mjs';
import { evidenceAddresses, termSource } from '../../build/sources.mjs';
import { drawing } from '../../build/drawings.mjs';
import { TERMS_CYCLE, areaCycle } from '../../build/plates.mjs';
import { addressFrom, cardPage } from '../../build/paths.mjs';
import { TERMS_WORD, TERM_PREFIX } from '../../consts/views.mjs';
import { ICON_ROW } from '../../consts/icons.mjs';
import { mark, icon } from '../service-icon/service-icon.mjs';
import { line } from '../lines/lines.mjs';

// the page of terms' own id, and the part of a term's id before its own
const TERMS_ID = 'terms';
const TERM_ID = (term) => TERM_PREFIX + makeDomId(term.id);
const CARD = 'card', NAME = 'name';
const PLUS = '<span class="plus" aria-hidden="true"></span>';

// A row that opens to a card: a plain block whose words can be selected; a click on the row that did not end a
// selection opens it (the page's script). Without a script every card stands open. Its name is a real button for the
// keyboard and a screen reader; where the row's thing has a page of its own (`href`), its name is a link to that page
// and the button is the row's plus, named by the name.
function openRow({ id, cls, lead, name, line, card, sources = '', href = null, open = false }) {
  const cardId = `${id}--${CARD}`;
  const opener = (inner, named = '') => `<button class="pr row-btn" type="button" hidden aria-expanded="${open}" aria-controls="${cardId}"${named}><span class="pr-face">${inner}</span></button>`;
  const nameOf = href ? `<a class="row-link" id="${id}--${NAME}" href="${E(href)}">${name}</a>` : opener(name) + `<span class="row-fallback">${name}</span>`;
  const plus = href ? opener(PLUS, ` aria-labelledby="${id}--${NAME}"`) : PLUS;
  return `<li class="pr pr-row"><div class="row pr-face ${cls}${open ? ' is-open' : ''}" id="${id}"><div class="row-head">${lead}<div class="row-text"><div class="row-name">${nameOf}${sources}</div>${line ? `<span class="row-line">${line}</span>` : ''}</div>${plus}</div>
<div class="row-card" id="${cardId}">${card}</div></div></li>`;
}

// an area page's head: its plate in its colour, its name
function head({ plate, cycle }) {
  return `<header class="head ov-head"><div class="masthead"><div class="plate" data-cycle="${cycle}">${plate}</div></div></header>`;
}

const areaName = (area, id) => `<h2 id="${id}--name" tabindex="-1" data-field="${E(area.name.ref)}">${E(area.name.text)}</h2>`;

// ---------- an area of brief cards: a row a card, in the page's order, each opening to its definition ----------
function briefArea(area, at) {
  const id = makeDomId(area.id);
  const rows = area.services.map((card, index) => {
    const definition = card.definitions[0] ?? null;
    return openRow({
      id: makeDomId(card.id), cls: 'brief-row', open: index === 0, lead: icon(card, ICON_ROW, at), name: field(card.name), href: addressFrom(at, cardPage(area.id, card.id)),
      line: definition ? field(definition.claim) : '',
      card: definition ? line(definition, { at, cls: 'def' }) : '',
    });
  }).join('');
  return `<section class="overview area-view small-area" id="${id}" aria-labelledby="${id}--name">
${head({ plate: areaName(area, id), cycle: areaCycle(area.id) })}
<ul class="rows briefs">${rows}</ul></section>`;
}

// ---------- the page of terms: a group an area that holds terms, in the index's order, a row a term ----------
const aliasesOf = (aliases) => aliases?.length
  ? `<p class="t-matters">${L('area.alsoCalled')} ${listOf(aliases.map(alias => field(alias)))}</p>`
  : '';

function termsView(areas = AREAS) {
  const holding = areas.filter((area) => area.terms.length);
  const groups = holding.map((area) => {
    const headId = `tg-${makeDomId(area.id)}`;
    const rows = area.terms.map((term) => openRow({
      id: TERM_ID(term), cls: 'term', lead: mark('what'), name: field(term.name), line: term.expansion ? field(term.expansion) : '',
      sources: termSource(evidenceAddresses(term.quotes), term.name),
      card: `<div class="ln def">${field(term.definition, { tag: 'p', attrs: ' class="ours"' })}</div>${aliasesOf(term.aliases)}${field(term.matters, { tag: 'p', attrs: ' class="t-matters"' })}`,
    })).join('');
    return `<section class="res-area" data-cycle="${areaCycle(area.id)}" aria-labelledby="${headId}"><div class="res-head"><span class="cyc-mark" aria-hidden="true"></span><h3 class="ra-n" id="${headId}">${field(area.name)}</h3></div>
<ul class="rows terms">${rows}</ul></section>`;
  }).join('\n');
  const plate = L(TERMS_WORD, { tag: 'h2', attrs: ` id="${TERMS_ID}--name" tabindex="-1"` });
  return `<section class="overview area-view terms-area" id="${TERMS_ID}" aria-labelledby="${TERMS_ID}--name">
${head({ plate, cycle: TERMS_CYCLE })}
${groups}
</section>`;
}

// ---------- an area the data names with no card: its plate, the search's empty shelf and one sentence ----------
function emptyArea(area, at) {
  const id = makeDomId(area.id);
  const sentence = L('area.noCards', { tag: 'p', fill: { area: field(area.name, { attrs: ' class="nc-area"' }) }, sources: { area: { field: area.name.ref } } });
  return `<section class="overview area-view empty-area" id="${id}" aria-labelledby="${id}--name">
${head({ plate: areaName(area, id), cycle: areaCycle(area.id) })}
<div class="empty">${drawing('snail', { label: T('search.emptyArt') })}${sentence}</div>
</section>`;
}

export { briefArea, emptyArea, termsView };
