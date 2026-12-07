// The same-frames gate: every state of every page renders the same picture from two roots, byte for byte. It is the
// law of any change that must not move the picture. No dependencies.
//
// usage: node tests/frames/same.mjs <port> <rootA> <rootB> <pages.json> [--only=<list>] [--shard=i/n] [--views=360,1440]
//          [--frames=2] [--out=<dir>] [--wait=900]
//   <rootA>, <rootB>  two folders that hold the same pages at the same paths (the design and a site's dist/, or two
//                     copies of a site; or one twice, to prove that a page is the same picture on every load: a state
//                     that differs from itself is named "unsteady" and judges nothing until it is made steady)
//   <pages.json>      a site's registry of pages; its "states" are compared: { "page": "cloudforest/index.html",
//                     "state": "?game=collect&state=ask" }, the page a path relative to each root; a state that comes to
//                     rest later than the others names its own wait in ms ("wait"), and is taken after it
//   --sample          use all registered states of the pages in this sample file before filtering and sharding
//   --only            keep states on the named pages (a list file or comma-separated paths)
//   --views           the widths to take (of 360, 768, 1024, 1280, 1440); all five when left out
//   --frames          how many viewports down the page to compare (2 when left out)
//   --out             review folder for the index and differing viewports, up to --max-bytes
// The harness settles the animations before capturing. The scheme is light and audio is muted.
// Math.random is seeded alike in both roots, so a page that draws at random draws the same.
// A difference names its frame and the box of the pixels that differ. A page of B wider than its view where A's is not
// (a sideways scroll) is broken.
// Exit 0 and "N states × M views, 0 differ" when all are the same; exit 1 and each difference named otherwise.
import { readFileSync, existsSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { browser, sleep, viewsOf } from '../lib/browser.mjs';
import { say, where } from '../lib/pixels.mjs';
import { recordFrames, reviewIndex } from '../lib/review-index.mjs';
import { RUN_FAILED, flag as flagOf, knownAs, pageAndRest } from '../lib/roots.mjs';
import { runnerSelector } from '../lib/selection.mjs';
import { frameStates } from './states.mjs';

const SUNSET_SETTLE_LIMIT = 2000;
const SCROLL_SETTLE = 150;   // ms after a scroll before its frame

const args = process.argv.slice(2);
const flag = (name, d) => flagOf(args, name, d);
const [port, rootA, rootB, statesPath] = args.filter((a) => !a.startsWith('--'));
if (!port || !rootA || !rootB || !statesPath) { console.error('usage: node tests/frames/same.mjs <port> <rootA> <rootB> <pages.json> [--only=<list>] [--shard=i/n] [--views=360,1440] [--frames=2] [--out=dir] [--wait=900]'); process.exit(2); }
let views;
try { views = viewsOf(flag('views', '360,768,1024,1280,1440')); } catch (e) { console.error(e.message); process.exit(2); }
const FRAMES = Number(flag('frames', 2)), WAIT = Number(flag('wait', 900)), outDir = flag('out', '');
// the states A's registry holds, each by its page and its state (run.mjs gives them): a renamed or moved state opens A
// at its "design" address where A does not know the new one, on the page the design names where it names one
const knownToA = new Set(JSON.parse(Buffer.from(flag('a-knows', ''), 'base64').toString() || '[]'));
const addressIn = (root, s) => pageAndRest(s.page, root === rootA && s.design && !knownToA.has(knownAs(s)) ? s.design : s.state);
const select = runnerSelector(args);
const site = flag('site', basename(dirname(statesPath)));
let candidates;
try {
  candidates = statesPath === '-' ? JSON.parse(readFileSync(0, 'utf8'))
    : frameStates(JSON.parse(readFileSync(statesPath, 'utf8')), flag('sample', ''));
} catch (err) {
  console.error(err.message);
  process.exit(2);
}
if (!candidates.length) { console.error('no state to compare'); process.exit(2); }
const states = select(candidates);
for (const s of states) for (const r of [rootA, rootB]) { const at = addressIn(r, s); if (!existsSync(join(r, at.page))) { console.error(`missing: ${join(r, at.page)}`); process.exit(2); } }

let differ = 0, unsteady = 0, broken = 0, compared = 0, slow = 0, failed = false;
let page = null;

async function settleSunsetFrame(limit) {
  const frame = () => new Promise(resolve => requestAnimationFrame(resolve));
  await document.fonts.ready;
  const deadline = performance.now() + limit;
  let settledFrames = 0;
  while (settledFrames < 2 && performance.now() < deadline) {
    await frame();
    const root = document.documentElement;
    const ready = root.classList.contains('is-live') && root.classList.contains('is-entered');
    const moving = document.getAnimations().some(animation => animation.playState === 'running' &&
      Number.isFinite(animation.effect.getComputedTiming().endTime));
    // Finishing the entrance can start the date walk on the following frame.
    settledFrames = ready && !moving ? settledFrames + 1 : 0;
  }
  if (settledFrames < 2) return false;

  // The registered arrival aligns the open row to its scroll margin. Opening the card moves
  // that margin's content after the initial scroll, so align the same row once layout is final.
  const target = location.hash ? document.querySelector('.row.is-open') : null;
  if (location.hash && !target) return false;
  target?.scrollIntoView({ block: 'start', behavior: 'instant' });
  await frame();
  await frame();
  return true;
}

// the frames of one state from one root at one view: the page loaded anew, its faces in, at rest
async function take(root, { state: s, width, height, wait = s.wait || WAIT }) {
  const at = addressIn(root, s), state = at.rest;
  if (!(await page.load(pathToFileURL(resolve(root, at.page)).href + state, { width, height, wait }))) return null;
  const sunset = site === 'cloudsunset';
  if (sunset && !await page.js(`(${settleSunsetFrame})(${SUNSET_SETTLE_LIMIT})`)) {
    return { issue: 'Sunset did not settle at its registered arrival' };
  }
  const hasDateStrip = sunset && await page.js("getComputedStyle(document.body).overflowY === 'auto'");
  const scrollport = hasDateStrip ? 'document.body' : 'document.documentElement';
  const scroll = hasDateStrip ? 'document.body' : 'window';
  const startsAtDestination = state.includes('#') || (sunset && new URLSearchParams(state).has('q'));
  const startY = startsAtDestination ? await page.js(hasDateStrip ? 'Math.round(document.body.scrollTop)' : 'Math.round(window.scrollY)') : 0;
  const total = await page.js(`${scrollport}.scrollHeight`);
  const stride = hasDateStrip ? await page.js('document.body.clientHeight') : height;
  // wider than the view it was given (a phone's window grows to its content, so the window's own width will not tell)
  const documentWidth = 'document.documentElement.scrollWidth';
  const scrollWidth = hasDateStrip ? `Math.max(${documentWidth}, document.body.scrollWidth)` : documentWidth;
  const wide = (await page.js(scrollWidth)) > width;
  const shots = [];
  for (let y = startY, n = 0; y < total && n < FRAMES; y += stride, n++) {
    await page.js(`${scroll}.scrollTo({top:${y},behavior:'instant'})`);
    await sleep(SCROLL_SETTLE);
    shots.push(await page.frame());
  }
  return { shots, total, wide, errors: page.errors().length };
}
const same = (a, b) => a.shots.length === b.shots.length && a.total === b.total && a.shots.every((x, i) => x.equals(b.shots[i]));
const review = reviewIndex(outDir, 'frames', flag('max-bytes'));

function differences(meta, left, right) {
  let first = -1;
  for (let i = 0; i < Math.max(left.shots.length, right.shots.length); i++) {
    if (!left.shots[i] || !right.shots[i] || !left.shots[i].equals(right.shots[i])) { first = i; break; }
  }
  if (first === -1) {
    review?.keep({ ...meta, step: 'page height' }, left.shots[0], right.shots[0]);
    return 'page height';
  }
  recordFrames(review, meta, left.shots, right.shots);
  const a = left.shots[first], b = right.shots[first];
  return `frame ${first + 1}, ${a && b ? say(where(a, b)) : 'missing from ' + (a ? 'B' : 'A')}`;
}

function reportUnsteady(what, { meta, left, right, reason }) {
  const detail = `Page heights ${left.total} and ${right.total} px`;
  unsteady++;
  console.log(`UNSTEADY ${what}: ${reason}, ${differences({ ...meta, kind: 'unsteady', detail }, left, right)}`);
}

try {
  // Hardware rasterization can vary the antialiasing of Sunset’s scrolled icon corners by one pixel.
  if (states.length) page = await browser(port, { settled: true, steady: true, softwareRaster: site === 'cloudsunset' });
  for (const s of states) {
    for (const [name, width, height] of views) {
      compared++;
      const view = { state: s, width, height };
      const a = await take(rootA, view), b = await take(rootB, view);
      const what = `${s.page}${s.state} at ${name}`;
      const meta = { site, state: knownAs(s), width };
      if (!a || !b || a.issue || b.issue) {
        broken++;
        const side = !a || a.issue ? 'A' : 'B';
        console.log(`BROKEN   ${what}: ${side}: ${(side === 'A' ? a : b)?.issue ?? 'the page did not load'}`);
        continue;
      }
      if (a.errors || b.errors) {
        broken++;
        console.log(`BROKEN   ${what}: script errors A ${a.errors}, B ${b.errors}`);
        continue;
      }
      if (b.wide && !a.wide) {
        broken++;
        console.log(`BROKEN   ${what}: B is wider than its view, A is not`);
        continue;
      }
      if (same(a, b)) {
        const again = await take(rootA, view);
        if (!again || again.issue || again.errors) {
          broken++;
          console.log(`BROKEN   ${what}: A failed on a second load`);
        } else if (!same(a, again)) {
          reportUnsteady(what, { meta, left: a, right: again, reason: 'the source differs from itself on a second load' });
        }
        continue;
      }
      // a difference. First, was a frame taken before the page had come to rest? Both are taken again with twice the
      // wait: the same picture then is a slow state, named in a note and passed. Second, is the state steady in A
      // itself? If A still differs from A, the page is not the same picture twice and judges nothing.
      const slower = (s.wait || WAIT) * 2;
      const slowerView = site === 'cloudsunset' ? view : { ...view, wait: slower };
      const a2 = await take(rootA, slowerView), b2 = await take(rootB, slowerView);
      const a3 = await take(rootA, slowerView);
      const failedRetake = [['A', a2], ['B', b2], ['A again', a3]].find(([, capture]) =>
        !capture || capture.issue || capture.errors);
      if (failedRetake) {
        broken++;
        const [side, capture] = failedRetake;
        const issue = capture?.issue ?? (capture ? `${capture.errors} script errors` : 'the page did not load');
        console.log(`BROKEN   ${what}: a retake failed on ${side}: ${issue}`);
        continue;
      }
      if (site === 'cloudsunset' && (!same(a, a2) || !same(b, b2))) {
        const referenceMoved = !same(a, a2);
        reportUnsteady(what, { meta, left: referenceMoved ? a : b, right: referenceMoved ? a2 : b2,
          reason: `the ${referenceMoved ? 'source' : 'candidate'} differs from itself on a fresh load` });
        continue;
      }
      if (!same(a2, a3)) {
        reportUnsteady(what, { meta, left: a2, right: a3, reason: 'the source differs from itself on a second load' });
        continue;
      }
      if (same(a2, b2)) { slow++; console.log(`note     ${what}: the same on a second take with a longer wait (a slow state)`); continue; }
      differ++;
      const detail = `Page heights ${a2.total} and ${b2.total} px`;
      console.log(`DIFFERS  ${what}: ${differences({ ...meta, detail }, a2, b2)}; ${detail}`);
    }
  }
} catch (e) {
  failed = true;
  console.error(`same: ${e.message}`);
} finally {
  if (page) await page.close();
}
if (failed) { console.log(`stopped after ${compared} compared: the browser failed (above)`); process.exit(RUN_FAILED); }
console.log(`${states.length} states × ${views.length} views = ${compared} compared, ${differ} differ, ${unsteady} unsteady, ${broken} broken${slow ? `, ${slow} slow (passed on a second take)` : ''}`);
process.exit(differ || unsteady || broken ? 1 : 0);
