// The words of the interface, read by the family's reader (scripts/build/words.mjs) from this app's locales/ and the
// family's; here, the page's front: a word escaped, "many" where a count other than 1 asks for it, its {slots} filled
// with markup given; every element that shows a word carries data-label="<key>", and where the word has slots,
// data-label-fill naming the source of each (docs/repository/testing.md, the marks).
import { join } from 'node:path';
import { wordsOf, form } from '../../../scripts/build/words.mjs';
import { SOURCE_ROOT, APP } from './paths.mjs';
import { E } from '../../../scripts/build/escape.mjs';

const SLOT = /\{(\w+)\}/g;
// the slot a count fills
const COUNT = 'count';

const { ABOUT, used, find, ownWords } = wordsOf(join(APP, 'locales'), SOURCE_ROOT);

// The word of a key, escaped, its slots filled from `fill` (which may hold markup) and {count} from the count; `many`
// where a count other than 1 is given. A key that names no word is a build error.
function word(key, count) {
  const found = find(key);
  if (found === undefined) throw new Error('no word ' + key);
  used.add(key);
  return form(found, count);
}

function T(key, { count, fill = {} } = {}) {
  const slots = count === undefined || COUNT in fill ? fill : { ...fill, [COUNT]: String(count) };
  return E(word(key, count)).replace(SLOT, (m, name) => (name in slots ? String(slots[name]) : m));
}

// the attribute that names the source of each slot of a word: { slot: { field | label | supplement: ref } }, the count
// a bare number or its field
function fillMark(sources, count) {
  const all = count === undefined || COUNT in sources ? sources : { ...sources, [COUNT]: count };
  return Object.keys(all).length ? ` data-label-fill="${E(JSON.stringify(all))}"` : '';
}

// An element that shows one word, naming its key and the sources of its slots.
function L(key, { tag = 'span', attrs = '', count, fill = {}, sources = {} } = {}) {
  return `<${tag} data-label="${key}"${fillMark(sources, count)}${attrs}>${T(key, { count, fill })}</${tag}>`;
}

// Lists may contain marked-up fields or links. Keep their order and punctuation in the locale.
function listOf([first = '', ...rest]) {
  return rest.reduce((list, item) => T('format.list', { fill: { list, item, comma: L('format.comma') } }), first);
}
const paired = (first, second) => T('format.pair', { fill: { first, second, mark: L('page.separator', { attrs: ' class="sep"' }) } });

export { T, L, listOf, paired, ABOUT, ownWords, used, word };
