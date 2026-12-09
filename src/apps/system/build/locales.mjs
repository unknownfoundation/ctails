// The sheets' words, read by the family's reader (scripts/build/words.mjs) from this app's locales/ and the family's;
// here, the sheets' front: a word escaped, its {slots} filled from vars, which may hold markup (a <code>, a link).
import { join } from 'node:path';
import { wordsOf, form, familyTree } from '../../../../scripts/build/words.mjs';
import { ROOT } from '../../../../scripts/build/places.mjs';
import { SOURCE_ROOT, APP } from './paths.mjs';
import { E } from '../../../../scripts/build/escape.mjs';

const SLOT = /\{(\w+)\}/g;

const { used, find: findOwn, ownWords } = wordsOf(join(APP, 'locales'), SOURCE_ROOT);

// a word the sheet shows as a product or the family says it is written as a pointer to that word, not a copy:
// "@cloudballoon:choice.answer", "@family:common.awsPage"
const POINTER = /^@([a-z]+):([\w.-]+)$/;
const FAMILY_SIDE = 'family';
const sources = {};
function pointed(w) {
  const m = typeof w === 'string' && POINTER.exec(w);
  if (!m) return w;
  const [, side, key] = m;
  let found;
  if (side === FAMILY_SIDE) found = familyTree(key);
  else { sources[side] ??= wordsOf(join(ROOT, 'src/apps', side, 'locales')); found = sources[side].find(key); }
  if (found === undefined) throw new Error(`the pointer ${w} names no word`);
  return found;
}
const find = (key) => pointed(POINTER.test(key) ? key : findOwn(key));

// the word of a key, escaped, its slots filled; `many` where a count n is given and is not 1
function T(key, vars = {}, n) {
  const w = find(key);
  if (w === undefined) throw new Error('no word ' + key);
  used.add(key);
  return E(form(w, n)).replace(SLOT, (_, k) => {
    if (!Object.hasOwn(vars, k)) throw new Error(`the word ${key} has no value for {${k}}`);
    return String(vars[k]);
  });
}
// a product's own word where it has one (`<key>.<product>`), else the word all products share (`<key>`)
const pick = (key, product, vars) => T(find(`${key}.${product}`) === undefined ? key : `${key}.${product}`, vars);
// a product's own word, escaped, read from that product's locales: the sheet shows a part in the product's words and
// holds no copy of them
const productWord = (product, key) => T(`@${product}:${key}`);
// the word of a key as it stands (no escape, slots left), for a script that fills it in the browser
function raw(key) {
  const w = find(key);
  if (w === undefined) throw new Error('no word ' + key);
  used.add(key);
  return w;
}

export { T, pick, raw, productWord, ownWords, used };
