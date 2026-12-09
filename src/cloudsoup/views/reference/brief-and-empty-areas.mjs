// Brief service rows and the empty area reading.
import { E, field, makeDomId } from '../../build/field-markup.mjs';
import { L, T } from '../../build/locales.mjs';
import { drawing } from '../../build/drawings.mjs';
import { areaCycle } from '../../build/plate-cycles.mjs';
import { addressFrom, cardPage } from '../../build/paths.mjs';
import { ICON_ROW } from '../../config/icon-sizes.mjs';
import { icon } from './service-icon.mjs';
import { line } from './statement-lines.mjs';

// A brief service keeps its own link and a separate control for its definition.
function briefRow({ id, lead, name, line, card, href, open }) {
  const cardId = `${id}--card`;
  const nameId = `${id}--name`;
  const link = `<a class="row-link" id="${nameId}" href="${E(href)}">${name}</a>`;
  const button = `<button class="pr row-btn" type="button" hidden aria-expanded="${open}" aria-controls="${cardId}" aria-labelledby="${nameId}"><span class="pr-face"><span class="plus" aria-hidden="true"></span></span></button>`;
  return `<li class="pr pr-row"><div class="row pr-face brief-row${open ? ' is-open' : ''}" id="${id}"><div class="row-head">${lead}<div class="row-text"><div class="row-name">${link}</div>${line ? `<span class="row-line">${line}</span>` : ''}</div>${button}</div>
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
    return briefRow({
      id: makeDomId(card.id), open: index === 0, lead: icon(card, ICON_ROW, at), name: field(card.name), href: addressFrom(at, cardPage(area.id, card.id)),
      line: definition ? field(definition.claim) : '',
      card: definition ? line(definition, { at, cls: 'def' }) : '',
    });
  }).join('');
  return `<section class="overview area-view small-area" id="${id}" aria-labelledby="${id}--name">
${head({ plate: areaName(area, id), cycle: areaCycle(area.id) })}
<ul class="rows briefs">${rows}</ul></section>`;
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

export { briefArea, emptyArea };
