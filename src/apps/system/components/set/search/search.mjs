// A search field, empty, with a word and focused, with what it found and with nothing found (the empty shelf and its
// hurrying snail). Cloud Soup names the field inside it and in a label out of sight; Cloud Sunset in a label above.
import { E } from '../../../build/html.mjs';
import { T } from '../../../build/locales.mjs';
import { sampleRef, SAMPLES } from '../../../build/content.mjs';
import { drawing } from '../../../build/drawings.mjs';
import { fig } from '../../sheet/dresses/dresses.mjs';
import { rowOf } from '../row/row.mjs';

const CLEAR = () => `<button class="btn btn-quiet clear" type="button"><span>${T('search.clear')}</span></button>`;
const EMPTY_FIELD = 0;    // the four fields of a product: empty, with a word and focused, with results, with none
const WORD_FIELD = 1;
const FOUND_FIELD = 2;
const NONE_FIELD = 3;

// a field: { entries } is Cloud Sunset's, its label above and no word inside
function field(id, value, entries, focused = false) {
  const label = T('search.label');
  return `<div class="search"><label${entries ? '' : ' class="vh"'} for="${id}">${label}</label><div class="field${focused ? ' is-focus' : ''}"><input id="${id}" type="search" value="${E(value)}" autocomplete="off"${entries ? '' : ` placeholder="${label}"`}>${value ? CLEAR() : ''}</div></div>`;
}

function search(p, { entries }) {
  const s = SAMPLES.searches[p.id];
  const id = (n) => `q${n}-${p.id}`;
  const found = T(entries ? 'search.foundEntries' : 'search.foundServices', { n: s.found.length }, s.found.length);
  const none = T(entries ? 'search.noEntry' : 'search.noService', { word: E(s.none) });
  return `${fig(T('search.empty'), field(id(EMPTY_FIELD), '', entries))}${fig(T('search.focused'), field(id(WORD_FIELD), s.word, entries, true))}
    ${fig(T('search.results'), `${field(id(FOUND_FIELD), s.word, entries)}<p class="found" role="status">${found}</p><ul class="rows">${s.found.map((k) => rowOf(entries)(k)).join('')}</ul>`)}
    ${fig(T('search.none'), `${field(id(NONE_FIELD), s.none, entries)}<div class="empty" role="status">${drawing('snail', { label: T('search.snail') })}<p class="empty-head">${T('search.nothing')}</p><p data-editorial="${sampleRef(s, 'none')}">${none}</p></div>`)}`;
}

export { search };
