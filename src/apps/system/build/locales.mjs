// The sheets' words, read by the family's reader (scripts/build/words.mjs) from this app's locales/ and the family's;
// here, the sheets' front: a word escaped, its {slots} filled from slot values, which may hold markup (a <code>, a link).
import { join } from 'node:path';
import { wordsOf, form, familyTree } from '../../../../scripts/build/words.mjs';
import { ROOT } from '../../../../scripts/build/places.mjs';
import { SOURCE_ROOT, APP } from './paths.mjs';
import { escapeHtmlValue } from '../../../../scripts/build/escape.mjs';

const SLOT = /\{(\w+)\}/g;

const { used: usedWordKeys, find: findOwn, ownWords: readOwnWords } = wordsOf(join(APP, 'locales'), SOURCE_ROOT);

// a word the sheet shows as a product or the family says it is written as a pointer to that word, not a copy:
// "@cloudballoon:choice.answer", "@family:common.awsPage"
const POINTER = /^@([a-z]+):([\w.-]+)$/;
const FAMILY_SIDE = 'family';
const sources = {};
function resolveWordPointer(word) {
  const pointer = typeof word === 'string' && POINTER.exec(word);
  if (!pointer) return word;
  const [, side, key] = pointer;
  let found;
  if (side === FAMILY_SIDE) found = familyTree(key);
  else { sources[side] ??= wordsOf(join(ROOT, 'src/apps', side, 'locales')); found = sources[side].find(key); }
  if (found === undefined) throw new Error(`the pointer ${word} names no word`);
  return found;
}
const find = (key) => resolveWordPointer(POINTER.test(key) ? key : findOwn(key));

// the word of a key, escaped, its slots filled; `many` where a count is given and is not 1
function renderWord(key, fills = {}, count) {
  const word = find(key);
  if (word === undefined) throw new Error('no word ' + key);
  usedWordKeys.add(key);
  return escapeHtmlValue(form(word, count)).replace(SLOT, (_, slotKey) => {
    if (!Object.hasOwn(fills, slotKey)) throw new Error(`the word ${key} has no value for {${slotKey}}`);
    return String(fills[slotKey]);
  });
}
// a product's own word where it has one (`<key>.<product>`), else the word all products share (`<key>`)
const pickProductWordText = (key, product, fills) => renderWord(find(`${key}.${product}`) === undefined ? key : `${key}.${product}`, fills);
// a product's own word, escaped, read from that product's locales: the sheet shows a part in the product's words and
// holds no copy of them
const productWordText = (product, key) => renderWord(`@${product}:${key}`);
// the word of a key as it stands (no escape, slots left), for a script that fills it in the browser
function readRawWord(key) {
  const word = find(key);
  if (word === undefined) throw new Error('no word ' + key);
  usedWordKeys.add(key);
  return word;
}

export { renderWord, pickProductWordText, readRawWord, productWordText, readOwnWords, usedWordKeys };
