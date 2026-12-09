// The geometry test: every state of a site's registry of pages (src/apps/<site>/pages.json) opened from its built pages
// (src/apps/<site>/dist/, or another copy's by --root) at 360, 768 and 1440, and held to two laws: the page does not scroll
// sideways, and on every element marked data-field the content is no larger than its box (nothing cut, nothing hidden:
// measure.mjs says what is measured, judge.mjs what is a finding). It sees the page at rest, as the browser lays it out;
// not a state a press reaches, not text a script writes later, not how a thing looks. A site that marks no element
// data-field has the second law read nothing, and the count line says so. An element not shown on purpose is named in a
// `note` line.
//
//   node tests/geometry/run.mjs <site> [--only=<list>] [--shard=i/n]
//     [--port=9800] [--root=<folder>] [--views=<widths>]
// Exit 0 and "geometry: <site>: N states × N views, N data-field elements read, N unseen, 0 findings" when nothing is wrong; 1 and each
// finding named otherwise; 2 on a wrong call or no state to open; 3 when the browser failed.
import { existsSync } from 'node:fs';
import { openSourceFiles } from '../../scripts/repository/source-files.mjs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { browser, viewsOf } from '../lib/browser.mjs';
import { ROOT, RUN_FAILED, flag, knownAs, registry } from '../lib/roots.mjs';
import { runnerSelector } from '../lib/selection.mjs';
import { judgeMeasure } from './judge.mjs';
import { measurePage } from './measure.mjs';
import { checkEntrySpacing, checkSearchField, ZOOM_VIEW } from './sunset.mjs';
import { checkVerdictSources } from './balloon.mjs';

const VIEWS = '360,768,1440';
const REVIEW_WIDTHS = new Set([360, 1440]);
const SUNSET_SPACING = new Set(['', '#qldb', '#snowball-edge']);
const STATIC_BALLOON = '?state=noscript';
const BALLOON_SOURCES = new Set(['right', 'wrong', 'wrong140', 'late', 'statements', 'evidence', 'paired-evidence', 'sources', 'noscript']);
const MEASURE = `(${measurePage.toString()})()`;   // the browser evaluates the function's own text
const DEFAULT_PORT = 9800;
const DEFAULT_WAIT = 900;   // ms a state is given to come to rest, where its registry names none
const WRONG_CALL = 2;
const USAGE = 'usage: node tests/geometry/run.mjs <site> [--only=<list>] [--shard=i/n] [--port=9800] [--root=<folder>] [--views=<widths>]';

const args = process.argv.slice(2);
const site = args.find((argument) => !argument.startsWith('--'));
if (!site) {
  console.error(USAGE);
  process.exit(WRONG_CALL);
}
const root = resolve(flag(args, 'root', ROOT));
const only = flag(args, 'only', '');
if (!openSourceFiles(root).exists(join('src/apps', site, 'pages.json'))) {
  console.error(`geometry: ${site}: no src/apps/${site}/pages.json in ${root}`);
  process.exit(WRONG_CALL);
}
const select = runnerSelector(args);
const candidates = registry(site, root).states;
if (!candidates.length) {
  console.error(`geometry: ${site}: no state to open: it read nothing`);
  process.exit(WRONG_CALL);
}
const states = select(candidates);
for (const state of states) {
  if (!existsSync(join(root, 'src/apps', site, 'dist', state.page))) {
    console.error(`geometry: ${site}: missing: ${join(root, 'src/apps', site, 'dist', state.page)}`);
    process.exit(WRONG_CALL);
  }
}

const requestedViews = flag(args, 'views');
let views;
try {
  views = viewsOf(requestedViews ?? VIEWS);
} catch (error) {
  console.error(error.message);
  process.exit(WRONG_CALL);
}
if (site === 'cloudsunset' && requestedViews === undefined) views.splice(1, 0, ZOOM_VIEW);
let searchFieldsRead = 0;
let spacingRead = 0;
let sourcesRead = 0;
let opened = 0;
let read = 0;
let unseen = 0;
let findingCount = 0;
let page = null;
let failed = false;
try {
  const balloonState = site === 'cloudballoon' ? (await import('../addresses/registered.mjs')).reachedState : null;
  if (states.length) page = await browser(Number(flag(args, 'port', DEFAULT_PORT)), { settled: true, steady: true });
  if (page && site === 'cloudballoon') {
    await page.send('DOM.enable');
    await page.send('CSS.enable');
  }
  for (const state of states) {
    for (const [name, width, height] of views) {
      const url = pathToFileURL(join(root, 'src/apps', site, 'dist', state.page)).href + state.state;
      const label = `${knownAs(state)} at ${name}`;
      if (!(await page.load(url, { width, height, wait: state.wait || DEFAULT_WAIT }))) {
        findingCount++;
        console.log(`FOUND   ${label}: the page did not stay on a file of the tree`);
        continue;
      }
      opened++;
      const result = judgeMeasure({ width, measure: await page.js(MEASURE) });
      if (site === 'cloudsunset' && REVIEW_WIDTHS.has(width) && SUNSET_SPACING.has(state.state)) {
        const spacing = await page.js(`(${checkEntrySpacing.toString()})(document, ${JSON.stringify(state.state)})`);
        spacingRead += spacing.read;
        result.findings.push(...spacing.findings);
      }
      if (site === 'cloudballoon' && REVIEW_WIDTHS.has(width)) {
        if (!await page.js(`(${balloonState})(${JSON.stringify(site)}, ${JSON.stringify(url)})`)) {
          result.findings.push('the page did not reach its registered quiz state');
        }
        const screen = new URLSearchParams(state.state).get('state');
        const sources = await checkVerdictSources(page, { required: BALLOON_SOURCES.has(screen),
          staticSources: state.state === STATIC_BALLOON });
        sourcesRead += sources.read;
        result.findings.push(...sources.findings);
      }
      if (site === 'cloudsunset' && width === ZOOM_VIEW[1]) {
        const search = await page.js(`(${checkSearchField.toString()})(document)`);
        searchFieldsRead += search.read;
        result.findings.push(...search.findings);
      }
      read += result.read;
      unseen += result.unseen;
      if (site === 'cloudballoon' || site === 'cloudsunset') result.findings.push(...page.errors());
      console.log(`MEASURED ${label}`);
      for (const name of result.unseenNames) console.log(`note    ${label}: not shown on purpose: ${name}`);
      for (const finding of result.findings) {
        findingCount++;
        console.log(`FOUND   ${label}: ${finding}`);
      }
    }
  }
} catch (err) {
  failed = true;
  console.error(`geometry: ${site}: ${err.message}`);
} finally {
  if (page) await page.close();
}
if (failed) {
  console.log(`geometry: ${site}: stopped after ${opened} views: the browser failed (above)`);
  process.exit(RUN_FAILED);
}
const note = read === 0 ? ' (no element marked data-field was seen: the second law read nothing)' : '';
if (site === 'cloudsunset' && views.includes(ZOOM_VIEW)) console.log(`geometry: ${searchFieldsRead} search fields measured at ${ZOOM_VIEW[1]} px`);
if (spacingRead) console.log(`geometry: ${spacingRead} Sunset gaps measured`);
if (sourcesRead) console.log(`geometry: ${sourcesRead} Balloon controls measured on hover and focus`);
console.log(`geometry: ${site}: ${states.length} states × ${views.length} views, ${read} data-field elements read, ${unseen} unseen, ${findingCount} findings${only ? ` in "${only}"` : ''}${note}`);
// the browser helper leaves a timer for each answer it waited on, so the run ends by exit, not by an empty loop
process.exit(findingCount ? 1 : 0);
