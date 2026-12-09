// Referenced locale keys exist, shared markup has word keys and site words respect the family namespaces.
// The locales check: the words of an app (src/apps/<site>/locales/) and of the family (src/family/locales/). An app
// may add its own words to a family's namespace. A key the code names in full (T('…'), L('…'), data-label="…") that no
// word holds; an app's word whose key the family already holds; the same word in two places, under one key or two (it
// lives once, in the family, unless the keys name things of their own); a word of the family's shared markup with no
// key. That each word of an app's own is shown is the app's build's check: it alone sees the keys the code composes.
// Its unit is a word (of the family's, then of each app's); a run that reads none ends red.
//
//   node scripts/check/locales.mjs [<site>] [--root=<folder>]
import { join, basename } from 'node:path';
import { pathExists, ROOT, ALL_APPS, APPS, only, rel, read, walk, report, walkAppCode } from './lib.mjs';

if (only && !ALL_APPS.includes(only)) {
  console.error(`locales: unknown site ${only}; choose from ${ALL_APPS.join(', ')}`);
  process.exit(2);
}

const FAMILY = join(ROOT, 'src/family', 'locales');
const KEY_IN_CODE = /\b(?:[TL]|renderWord|renderLabelledWord)\('([a-z]+(?:\.[A-Za-z0-9]+)+)'|data-label="([a-z]+(?:\.[A-Za-z0-9]+)+)"/g;
// the family's shared markup: an element, its attributes and its text; the marks of a word's key; a named attribute
const TAG = /<([a-z][a-z0-9]*)\b([^>]*)>([^<]*)/g;
const MARK = /\bdata-(?:label|word)="([^"]+)"/;
const ARIA_MARK = /\bdata-(?:label|word)-aria="([^"]+)"/;
const NAMED = /\b(aria-label|title|alt)="([^"]+)"/;
const LETTERS = /[A-Za-z]{2}/;
const PART = /:(first|rest)$/;
// a word the sheets point to rather than copy ("@cloudballoon:choice.mine")
const POINTER = /^"@/;
// the same word under keys of two places, each naming a thing of its own: they stay apart, each for its reason
const APART = [
  { keys: ['family:about.foot.button', 'cloudforest:about.title'], why: 'the shared and Forest footers label the same About control through their own keys' },
  { keys: ['family:about.parts.maker.contact', 'cloudforest:about.gaps.maker'], why: 'Cloud Forest\'s dialog names its gaps by its own parts' },
  { keys: ['family:bar.label', 'system:sounds.products'], why: 'the bar\'s name, and a heading of the sheet of sounds' },
  { keys: ['family:credits.icons', 'cloudforest:about.credits.awsIcons'], why: 'Cloud Forest\'s dialog names its credits by its own parts' },
  { keys: ['family:question.right', 'cloudforest:score.right'], why: 'a quiz\'s count, and a line of a game\'s score, written from the score\'s keys' },
  { keys: ['family:row.arrow', 'cloudsoup:panel.scrollArrow'], why: 'Sunset points to a replacement and Soup cues horizontal table scrolling' },
  { keys: ['cloudballoon:answer.openMark', 'cloudforest:review.sign.gain'], why: 'expand an answer disclosure, and add points to a score' },
  { keys: ['cloudballoon:answer.closeMark', 'cloudforest:review.sign.loss'], why: 'collapse an answer disclosure, and subtract points from a score' },
  { keys: ['cloudforest:sets.pass', 'system:sound.pass'], why: 'the action of passing a turn, and the name of its sound on the sound sheet' },
  { keys: ['cloudforest:setup.answers', 'system:marks.answers'], why: 'the setup\'s way to answer, and a seat\'s mark' },
  { keys: ['cloudforest:setup.next', 'cloudsoup:steps.next', 'system:button.next'], why: 'three controls, each moving on in its own place' },
  { keys: ['cloudforest:tool.rules', 'cloudsoup:panel.rules'], why: 'a game\'s rules, and a service\'s rules on AWS' },
];
const findings = [];

const isWord = (v) => typeof v === 'string' || (v && typeof v === 'object' && 'one' in v);
const load = (dir) => Object.fromEntries(walk(dir, (n) => n.endsWith('.json')).map((f) => [basename(f, '.json'), JSON.parse(read(f))]));
function find(tree, key) {
  let v = tree;
  for (const p of key.split('.')) v = v === undefined || v === null ? undefined : v[p];
  return isWord(v) ? v : undefined;
}
function words(tree, prefix = '') {
  return Object.entries(tree).flatMap(([k, v]) => (k.startsWith('_') ? [] : isWord(v) ? [[prefix + k, JSON.stringify(v)]] : v && typeof v === 'object' && !Array.isArray(v) ? words(v, prefix + k + '.') : []));
}

const shared = load(FAMILY);
let wordsRead = Object.values(shared).reduce((sum, tree) => sum + words(tree).length, 0);
let keysRead = 0;
let markupRead = 0;
const seen = new Map();   // key + word → the apps that hold it
for (const a of APPS) {
  const dir = join(ROOT, 'src/apps', a, 'locales');
  if (!pathExists(dir)) continue;
  const own = load(dir);
  wordsRead += Object.values(own).reduce((sum, tree) => sum + words(tree).length, 0);
  for (const [ns, o] of Object.entries(own)) for (const [k] of words(o)) {
    if (find(shared, `${ns}.${k}`)) findings.push(`${rel(join(dir, ns + '.json'))}: "${ns}.${k}" redefines the family's word`);
  }
  for (const f of walkAppCode(join(ROOT, 'src/apps', a), (n) => /\.(m?js|html)$/.test(n))) {
    for (const m of read(f).matchAll(KEY_IN_CODE)) {
      if (a !== 'system' && a !== 'cloudsoup' && m[0].startsWith('renderWord(')) continue;
      if (a !== 'cloudsoup' && m[0].startsWith('renderLabelledWord(')) continue;
      const key = m[1] || m[2];
      keysRead++;
      if (!find(own, key) && !find(shared, key)) findings.push(`${rel(f)}: the key "${key}" names no word`);
    }
  }
  for (const [ns, o] of Object.entries(own)) for (const [k, w] of words(o)) {
    const id = `${ns}.${k}=${w}`;
    seen.set(id, [...(seen.get(id) || []), a]);
  }
}
if (!only) for (const [id, apps] of seen) if (apps.length > 1) findings.push(`${id.split('=')[0]}: the same word in ${apps.join(', ')}: it lives once, in the family`);

// the same word under different keys in two places (the family, or apps): it lives once, in the family, unless the
// keys name things of their own (APART); a word the sheets point to is no copy
if (!only) {
  const placed = new Map();   // word → "place:key" …
  const places = [['family', shared], ...APPS.map((a) => [a, pathExists(join(ROOT, 'src/apps', a, 'locales')) ? load(join(ROOT, 'src/apps', a, 'locales')) : {}])];
  for (const [place, tree] of places) for (const [ns, o] of Object.entries(tree)) for (const [k, w] of words(o)) {
    if (POINTER.test(w)) continue;
    placed.set(w, [...(placed.get(w) || []), `${place}:${ns}.${k}`]);
  }
  for (const [w, at] of placed) {
    if (new Set(at.map((x) => x.split(':')[0])).size < 2) continue;
    if (APART.some((g) => at.every((x) => g.keys.includes(x)))) continue;
    findings.push(`the same word ${w.slice(0, 50)} under ${at.join(', ')}: it lives once, in the family`);
  }
}

// the family's shared markup (components/*/*.html): every text and every named attribute (aria-label, title, alt)
// carries the key of its word (data-label or data-word; data-label-aria or data-word-aria), and every key it names
// is the family's word, or a word every product holds of its own; a name's two parts are key:first and key:rest
if (!only) {
  const shared = load(FAMILY);
  const products = APPS.filter((a) => a !== 'system').map((a) => load(join(ROOT, 'src/apps', a, 'locales')));
  const known = (key) => find(shared, key) || products.every((own) => find(own, key));
  for (const f of walk(join(ROOT, 'src/family', 'components'), (n) => n.endsWith('.html'))) {
    const text = read(f).replace(/<!--[\s\S]*?-->/g, '');
    markupRead++;
    for (const [, tag, attrs, body] of text.matchAll(TAG)) {
      const mark = MARK.exec(attrs), aria = ARIA_MARK.exec(attrs), named = NAMED.exec(attrs);
      if (LETTERS.test(body) && !mark && tag !== 'style' && tag !== 'script') findings.push(`${rel(f)}: <${tag}> holds "${body.trim().slice(0, 40)}" with no key of its word`);
      if (named && !aria) findings.push(`${rel(f)}: <${tag}> ${named[1]}="${named[2].slice(0, 40)}" with no key of its word`);
      for (const m of [mark, aria].filter(Boolean)) for (const key of m[1].split(' ')) {
        if (!known(key.replace(PART, ''))) findings.push(`${rel(f)}: the key "${key}" names no word of the family's`);
      }
    }
  }
}
report('locales', findings, [[wordsRead, 'words', 'no locales file holds a word'], [keysRead, 'keys named in code'], [markupRead, 'family markup files']]);
