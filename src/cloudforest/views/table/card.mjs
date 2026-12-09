// EDGE INVENT INJECT NAME COMMENT FLOW SHAPE ERROR ESCAPE MODULE DEAD
// A card of the deck: its corner (the rank and its suit's sign), its suit for a screen reader, the seal of a card with
// an effect (Last card's ace, queen and king), its creature's picture and its caption.
import { areaCardCaption } from './area-card-caption.mjs';
import { E } from '../../../apps/cloudforest/build/html.mjs';
import { T, wordSpan } from '../../build/locales.mjs';
import { aceReasonWord } from '../../engine/deck/ace-reason.mjs';
import { use } from '../../build/drawings.mjs';
import { ICONS } from '../../build/paths.mjs';
import { areaNames, rankField } from '../../build/page-data.mjs';
import { serviceNameWithoutPrefix } from '../../build/content.mjs';
import { suitWord } from '../../engine/deck/deck-vocabulary.mjs';
import { AREA_CAPTION } from '../../../apps/cloudforest/consts/captions.mjs';

function suitShape(suit) {
  const key = suitWord(suit);
  return `<svg class="sign" role="img"><title data-label="${E(key)}">${T(key)}</title><use href="#s-${E(suit)}"></use></svg>`;
}

export function cardRank(card) {
  const key = aceReasonWord(card);
  const hint = key ? ` title="${T(key)}" aria-description="${T(key)}"` : '';
  return `<b class="rk" data-field="${rankField(card.rank)}"${hint}>${E(card.rank)}</b>`;
}

export function cardCaption(c, { kind = AREA_CAPTION, names = areaNames } = {}) {
  if (kind!==AREA_CAPTION) throw new Error('Unknown card caption '+kind);
  return areaCaption(c,names);
}

function areaCaption(c, names) {
  const name = names[c.area];
  if (!c.area || !name) throw new Error('Forest card ' + c.id + ' has no area name: ' + c.area);
  return areaCardCaption({area:c.area,name,escape:E});
}

// a card drawn small beside a rule line leaves its caption out: the words beside it say what it is
function card(c, { playable = false, kind = AREA_CAPTION, isCaptioned = true } = {}) {
  return `<span class="card" data-suit="${E(c.suit)}"${c.kind ? ` data-kind="${E(c.kind)}"` : ''} data-band="${c.print}" data-creature="${c.creature}" data-id="${E(c.id)}"${playable ? ' data-playable' : ''}>`
    + `<span class="corner">${cardRank(c)}${use('s-' + c.suit, 'sign')}</span>`
    + `<span class="vh">${wordSpan(suitWord(c.suit))}</span>`
    + `<span class="field">${use('gi-' + c.art, 'art')}</span>`
    + (isCaptioned ? cardCaption(c, { kind }) : '') + '</span>';
}

export function serviceIcon(service, size, area) {
  const initial = serviceNameWithoutPrefix(service.name).charAt(0).toUpperCase();
  return service.icon ? `<span class="ib"><img src="${ICONS}aws/${E(service.icon)}" alt="" width="${size}" height="${size}"></span>` : `<span class="ib letter-tile" aria-hidden="true"><svg viewBox="0 0 32 32" width="${size}" height="${size}"><text x="16" y="23" data-initial-field="cloudsoup/areas/${E(area)}.json#services[id=${E(service.id)}].name">${E(initial)}</text></svg></span>`;
}

export { card, suitShape };
