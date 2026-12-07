// Fills a site's built folder (src/apps/<site>/dist/) with every file its pages load, so the folder is the whole site and
// can be put on a host alone. A page addresses its files by the folders of dist/; this tool knows where each lives in
// the repository:
//   family/animals/…        src/family/assets/animals/portraits/…   (the animals' portraits)
//   family/logos/, icons/, fonts/   src/family/assets/logos/, icons/, fonts/
//   family/sound/press.js   written, not copied: the family's sound with its press (sound.mjs)
//   family/…             src/family/…      (the rest of what the four share)
//   <site>/…                src/apps/<site>/…          (the site's own; its pages are built, not copied)
//   <another site>/…        src/apps/<another site>/dist/<another site>/…   (another site's file as its build ships it)
// It reads each page's href and src (stylesheets, scripts, pictures, the icon), then each stylesheet's url() and
// @import, and copies each file once. A link to another page (.html) is not a file to copy: another site is reached
// by its address. It fails on a file it cannot find. A site whose build.json names `parts` (data a page loads when it
// is asked for) also gets them and their list written, by parts.mjs, which holds their budget.
//
//   node scripts/build/dist.mjs <site>
import { readFileSync, writeFileSync, mkdirSync, readdirSync, statSync, copyFileSync, existsSync, unlinkSync, rmdirSync } from 'node:fs';
import { dirname, join, relative, resolve, sep, posix } from 'node:path';
import { fileURLToPath } from 'node:url';
import { PRESS, familyPress } from './sound.mjs';
import { resolveParts, writeParts } from './parts.mjs';
import { readApps } from './places.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const site = process.argv[2];
if (!site || !existsSync(join(ROOT, 'src/apps', site))) { console.error('usage: node scripts/build/dist.mjs <site>'); process.exit(2); }
const DIST = join(ROOT, 'src/apps', site, 'dist');
const FAMILY = join(ROOT, 'src/family');
// a file written here, not copied
const MADE = { [PRESS.at]: familyPress };
const CODE_LICENCE = 'family/LICENSE';
const CONTENT_LICENCE = 'family/LICENSE-CONTENT';
const FONT_LICENCE = 'family/fonts/ofl.txt';
const FROM = [
  [CONTENT_LICENCE, join(ROOT, 'LICENSE-CONTENT')],
  [CODE_LICENCE, join(ROOT, 'LICENSE')],
  ['family/animals/', join(FAMILY, 'assets', 'animals', 'portraits')],
  ['family/logos/', join(FAMILY, 'assets', 'logos')],
  ['family/icons/', join(FAMILY, 'assets', 'icons')],
  ['family/fonts/', join(FAMILY, 'assets', 'fonts')],
  ['family/', FAMILY],
  [`${site}/`, join(ROOT, 'src/apps', site)],
  // another site's file, as that site's build ships it (the design system's sheet of sounds plays each site's own)
  ...readApps(ROOT).filter((s) => s !== site).map((s) => [`${s}/`, join(ROOT, 'src/apps', s, 'dist', s)]),
];
const FILE = /\.(css|js|mjs|json|svg|png|jpg|jpeg|webp|gif|ico|woff2?|ttf|otf)$/i;

const pages = [];
(function walk(d) {
  for (const n of readdirSync(d)) {
    const p = join(d, n);
    if (statSync(p).isDirectory()) walk(p); else if (n.endsWith('.html')) pages.push(p);
  }
})(DIST);

const copied = new Set(); let faults = 0;
const where = (abs) => relative(DIST, abs).split(sep).join(posix.sep);
function source(at) {
  for (const [prefix, dir] of FROM) if (prefix.endsWith('/') ? at.startsWith(prefix) : at === prefix) {
    return prefix.endsWith('/') ? join(dir, at.slice(prefix.length)) : dir;
  }
  return null;
}
// `loads` is the set of the files one page loads, kept for the budget of a page's first load: a stylesheet another page
// copied already still brings in the files it names, which `named` keeps by stylesheet
const named = new Map();
function addLoad(at, loads) {
  if (loads.has(at)) return;
  loads.add(at);
  for (const child of named.get(at) || []) addLoad(child, loads);
}
function take(abs, loads) {
  const at = where(abs);
  if (loads) addLoad(at, loads);
  if (copied.has(at)) return;
  copied.add(at);
  if (MADE[at]) { mkdirSync(dirname(abs), { recursive: true }); writeFileSync(abs, MADE[at]()); return; }
  let src = source(at);
  if (!src || !existsSync(src)) {
    // a file the build wrote into dist itself (the site's bundled stylesheet) has no source to copy: it is read as it is
    if (!existsSync(abs)) { faults++; console.error(`dist: no source for ${at}`); return; }
    src = abs;
  } else {
    mkdirSync(dirname(abs), { recursive: true });
    copyFileSync(src, abs);
  }
  if (at.endsWith('.css')) {
    const css = readFileSync(src, 'utf8').replace(/\/\*[\s\S]*?\*\//g, '');
    const children = [];
    named.set(at, children);
    for (const m of css.matchAll(/url\(\s*(['"]?)(?<url>[^'")]+)\1\s*\)|@import\s+(['"])(?<imported>[^'"]+)\3/g)) {
      const u = (m.groups.url || m.groups.imported).split('#')[0].split('?')[0];
      if (!u || /^(data|https?):/i.test(u)) continue;
      children.push(where(resolve(dirname(abs), u)));
      take(resolve(dirname(abs), u), loads);
    }
  }
}
const loadsOfPage = new Map();
for (const page of pages) {
  const html = readFileSync(page, 'utf8');
  const loads = new Set();
  loadsOfPage.set(page, loads);
  for (const m of html.matchAll(/\s(?:href|src)="([^"]+)"/g)) {
    const u = m[1].split('#')[0].split('?')[0];
    if (!u || /^[a-z]+:/i.test(u) || !FILE.test(u)) continue;
    take(resolve(dirname(page), u), loads);
  }
}
// The files a site's script asks for at run time, by an address it builds (Cloud Forest's "another animal" sets
// '../family/animals/' + a + '.svg'): no page names them, so the site lists them in the `dist` part of its
// src/apps/<site>/build.json, { "files": ["family/animals/owl.svg", …] }, each a path in dist/.
const build = JSON.parse(readFileSync(join(ROOT, 'src/apps', site, 'build.json'), 'utf8'));
const extra = build.dist;
if (extra) for (const f of extra.files) take(join(DIST, f));
if (extra?.deferredFiles) {
  const paths = JSON.parse(readFileSync(join(DIST, site, extra.deferredFiles), 'utf8'));
  for (const path of paths) take(join(DIST, path));
}
// Copyright and licence notices travel with the files they cover without adding a first-load request.
for (const notice of [CODE_LICENCE, CONTENT_LICENCE]) take(join(DIST, notice));
if ([...copied].some(path => /^family\/fonts\/.*\.(?:woff2?|ttf|otf)$/i.test(path))) take(join(DIST, FONT_LICENCE));
// The site's parts of the data (the `parts` of its build.json, written by parts.mjs), only where it names them: the list
// of parts and each part go into dist/, and the budget of a part and of a page's first load is held.
let partsWritten = null;
if (build.parts) {
  const weighed = pages.map((page) => ({
    page: where(page),
    bytes: statSync(page).size,
    files: [...loadsOfPage.get(page)].filter((at) => existsSync(join(DIST, at))).map((at) => ({ at, bytes: statSync(join(DIST, at)).size })),
  }));
  partsWritten = writeParts({ root: ROOT, dist: DIST, parts: resolveParts(ROOT, site, build.parts), pages: weighed });
  for (const problem of partsWritten.problems) { faults++; console.error(`dist: ${problem}`); }
  for (const at of partsWritten.files) copied.add(at);
}
// only what a page loads stays in the built site: a file of dist/ that is neither a page nor a file taken above goes,
// and then a folder left empty
let pruned = 0;
const keep = new Set([...pages.map(where), ...copied]);
(function prune(d) {
  for (const n of readdirSync(d)) {
    const p = join(d, n);
    if (statSync(p).isDirectory()) { prune(p); if (!readdirSync(p).length) rmdirSync(p); }
    else if (!keep.has(where(p))) { unlinkSync(p); pruned++; }
  }
})(DIST);
const partsNote = partsWritten && !partsWritten.problems.length ? `, ${partsWritten.list.length} part${partsWritten.list.length === 1 ? '' : 's'}` : '';
console.log(`dist ${site}: ${pages.length} page${pages.length === 1 ? '' : 's'}, ${copied.size} files${partsNote}, ${pruned} pruned, ${faults} faults`);
process.exit(faults ? 1 : 0);
