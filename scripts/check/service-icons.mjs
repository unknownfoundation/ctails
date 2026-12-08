// Every service icon file or AWS sprite symbol reaches a built page, as required by Service Icons.
// Reads page resources and registered loader markup. Arbitrary URLs computed by script are outside this scan.
//   node scripts/check/service-icons.mjs [<site>] [--root=<folder>]
import { existsSync, readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { firstLoad } from '../lib/first-load.mjs';
import { readDist, readParts, realContext } from './built.mjs';
import { walk as elements, parse } from './html.mjs';
import { APPS, ROOT, only, read, rel, report, walk } from './lib.mjs';
import { partMarkup } from './texts/parts.mjs';

const SOURCE = join(ROOT, 'src/family', 'assets', 'icons');
const ICONS = join('family', 'icons');
const ICON_PATH = /(?:^|\/)family\/icons\/.+\.svg$/;
const AWS_SYMBOL = /^a-/;
const EMBEDDED_SVG = 'data:image/svg+xml;base64,';
const PACKAGE_MANIFEST = join(ROOT, 'src/family', 'config', 'aws-icon-files.json');

const digest = bytes => createHash('sha256').update(bytes).digest('hex');
const svg = name => name.endsWith('.svg');
const markup = name => svg(name) || name.endsWith('.html');
const findings = [];
const sourceIcons = new Map(walk(SOURCE, svg).map(path => [join(ICONS, relative(SOURCE, path)), path]));
const embedded = new Set();
const referencedSources = new Set();
const publicPartReferences = new Set();
let pagesRead = 0;
let builtIcons = 0;
let symbolsRead = 0;

function inspectMarkup({ path, tree }, recordIcon, usedSymbols, choiceIcons) {
  const symbols = [];
  const references = new Set();
  for (const { name, attributes, line } of elements(tree)) {
    if (name === 'symbol' && AWS_SYMBOL.test(attributes.id ?? '')) symbols.push({ id: attributes.id, line });
    if (name === 'use') {
      const href = attributes.href ?? attributes['xlink:href'];
      if (href?.startsWith('#')) references.add(href.slice(1));
    }
    if (name === 'img') recordIcon(attributes.src ?? '');
    // The wrong-answer view inserts the picture associated with its selected choice.
    if (choiceIcons && attributes?.['data-icon']) recordIcon('../family/icons/' + attributes['data-icon'] + '.svg');
  }
  for (const { id, line } of symbols) {
    if (references.has(id)) usedSymbols.add(id);
    else findings.push(`${path}:${line}: no page uses symbol #${id}`);
  }
  symbolsRead += symbols.length;
}

function inspectPages(dist, pages, parts, site, extra = []) {
  pagesRead += pages.length;
  const dependencies = new Map();
  const referenced = new Set(extra);
  const usedSymbols = new Set();
  const runtimeReferences = new Set();

  function recordIcon(url, from, references = referenced) {
    if (url.startsWith(EMBEDDED_SVG)) {
      embedded.add(digest(Buffer.from(url.slice(EMBEDDED_SVG.length), 'base64')));
      return;
    }
    const address = url.split(/[?#]/)[0];
    if (!ICON_PATH.test(address) || /^(?:[\w+.-]+:|\/\/)/.test(address)) return;
    const target = address.startsWith('/') ? join(dist, address) : resolve(dirname(from), address);
    if (target.startsWith(dist + sep)) references.add(relative(dist, target));
  }

  for (const page of pages) {
    const file = join(ROOT, page.path);
    inspectMarkup(page, url => recordIcon(url, file), usedSymbols, site === 'cloudforest' || page.path.startsWith('dist/cloudforest/'));
    const { sizes } = firstLoad(file, { dist, dependencies });
    for (const path of sizes.keys()) {
      const at = relative(dist, path);
      if (ICON_PATH.test(at)) referenced.add(at);
    }
  }

  if (parts.length) {
    const home = join(dist, site, 'index.html');
    for (const part of parts) inspectMarkup(part, url => recordIcon(url, home, runtimeReferences), usedSymbols, site === 'cloudforest');
    for (const at of runtimeReferences) {
      referenced.add(at);
      if (site !== 'system') publicPartReferences.add(at);
    }
  }
  return { referenced, usedSymbols };
}

function inspectFiles(dist, referenced) {
  const built = walk(join(dist, ICONS), svg);
  builtIcons += built.length;
  for (const path of built) {
    const at = relative(dist, path);
    const source = sourceIcons.get(at);
    if (!referenced.has(at)) findings.push(`${rel(path)}: no page uses this icon`);
    if (!source) continue;
    if (referenced.has(at)) referencedSources.add(at);
    if (!readFileSync(path).equals(readFileSync(source))) findings.push(`${rel(path)}: differs from the source artwork`);
  }
  for (const at of referenced) {
    if (!existsSync(join(dist, at))) findings.push(`${rel(dist)}: missing built icon ${at}`);
  }
}

for (const site of APPS) {
  const app = join(ROOT, 'src/apps', site);
  const dist = join(app, 'dist');
  const { pages, assets } = readDist(site);
  const hasBuild = existsSync(join(app, 'build.json'));
  if (!pages.length && (only || hasBuild)) findings.push(`${site}: no built page`);
  const parts = hasBuild ? readParts(site, assets, partMarkup, realContext(site), findings).documents : [];
  const { referenced, usedSymbols } = inspectPages(dist, pages, parts, site);
  inspectFiles(dist, referenced);
  for (const file of walk(join(app, 'assets'), markup)) {
    for (const { name, attributes, line } of elements(parse(read(file)))) {
      if (name !== 'symbol' || !AWS_SYMBOL.test(attributes.id ?? '')) continue;
      symbolsRead++;
      if (!usedSymbols.has(attributes.id)) findings.push(`${rel(file)}:${line}: no page uses symbol #${attributes.id}`);
    }
  }
}

if (!only) {
  const dist = join(ROOT, 'dist');
  if (existsSync(dist)) {
    const pages = walk(dist, name => name.endsWith('.html')).map(file => ({ path: rel(file), tree: parse(read(file)) }));
    if (!pages.length) findings.push('dist: no assembled page');
    const { referenced } = inspectPages(dist, pages, [], null, publicPartReferences);
    inspectFiles(dist, referenced);
  }
  const hashes = existsSync(PACKAGE_MANIFEST) ? JSON.parse(read(PACKAGE_MANIFEST))?.files : null;
  if ([...sourceIcons.keys()].some(at => at.startsWith(join(ICONS, 'aws') + sep)) &&
      (!hashes || typeof hashes !== 'object' || Array.isArray(hashes))) {
    findings.push(`${rel(PACKAGE_MANIFEST)}: missing package digest authority`);
  }
  for (const [at, path] of sourceIcons) {
    const hash = digest(readFileSync(path));
    if (!referencedSources.has(at) && !embedded.has(hash)) findings.push(`${rel(path)}: no page uses this icon`);
    if (hashes && at.startsWith(join(ICONS, 'aws') + sep) && hashes[relative(join(ICONS, 'aws'), at)] !== hash) {
      findings.push(`${rel(path)}: differs from the package digest`);
    }
  }
}

report('service-icons', findings, [
  [pagesRead, 'built pages', 'no built page (build the sites first)'],
  [sourceIcons.size, 'source icons', 'no service icon source files'],
  [builtIcons, 'built icons'],
  [symbolsRead, 'symbols'],
]);
