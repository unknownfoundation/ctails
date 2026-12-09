// Cloud Sunset's build: writes dist/cloudsunset/index.html as static HTML from the site's data/, locales/ and
// config/, for the day the register was checked, or the day given (it reads no clock),
// checks it, and fails on any problem.
//
//   node src/apps/cloudsunset/build.mjs [--checked-on=YYYY-MM-DD]      (or: node scripts/build/build.mjs cloudsunset, which also bundles)
import { requireWebSearchRules } from '../../scripts/build/web-search-words.mjs';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { CONFIG } from './build/config.mjs';
import { CHECKED, ENTRIES, RENAMES, VERSIONS } from '../apps/cloudsunset/build/content.mjs';
import { ABOUT, ownWords, used } from './build/locales.mjs';
import { DIST } from './build/paths.mjs';
import { problems, warn } from '../apps/cloudsunset/build/problems.mjs';
import { stand } from '../apps/cloudsunset/build/standing.mjs';
import { entryIcons, page } from '../apps/cloudsunset/components/page/page.mjs';
import { checkPage, figuresInWords, wordsShown } from '../../scripts/build/page-checks.mjs';
import { buildStamp } from '../../scripts/build/build-stamp.mjs';
import { addRobotsMeta, readRobotsAgents } from '../../scripts/build/robots.mjs';

requireWebSearchRules();

const ROBOTS_AGENTS = readRobotsAgents();

// what must not be left on the page: words of settings or credits, a way to a repository
const foundation = new URL(ABOUT.foot.makerAddress);
const LEFT_BEHIND = ['Download this product', 'Credits', foundation.host + foundation.pathname + '/', 'GitHub Pages', 'Open an issue', 'Star on GitHub',
  'repository', 'Settings', '>Star<'];
const CHECKED_ON = '--checked-on';
const DAY = /^\d{4}-\d{2}-\d{2}$/;

// the day of the check the page stands on: the day the register was checked, or another given as
// --checked-on=YYYY-MM-DD (or --checked-on YYYY-MM-DD)
function dayAsked(args) {
  const at = args.findIndex((a) => a === CHECKED_ON || a.startsWith(CHECKED_ON + '='));
  if (at < 0) return CHECKED;
  const day = args[at] === CHECKED_ON ? args[at + 1] : args[at].slice(CHECKED_ON.length + 1);
  if (!DAY.test(day ?? '')) {
    console.error('usage: node src/apps/cloudsunset/build.mjs [--checked-on=YYYY-MM-DD]');
    process.exit(2);
  }
  return day;
}

function build(checkedOn) {
  const standing = stand(checkedOn);
  const icons = entryIcons();
  const html = addRobotsMeta(page(checkedOn, standing, icons, buildStamp), ROBOTS_AGENTS);
  figuresInWords(ownWords(), CONFIG.namesWithFigures, warn);
  checkPage(html, { used, warn, leftBehind: LEFT_BEHIND });
  // Two scopes label the entry by its place alone, but the closed set maps every value to a word.
  const apart = ['scope.service', 'scope.version'];
  const versionsAhead = standing.versionsIn('versions-ahead').length;
  const versionsUndated = standing.versionsIn('versions-undated').length;
  if (!standing.groups.some((g) => g.last > checkedOn)) apart.push('tile.moveTo');
  if (!versionsUndated) apart.push('group.noEndDate');
  if (!RENAMES.some((r) => r.oldNameNowNames)) apart.push('card.oldNameNowNames');
  wordsShown(ownWords(), used, warn, apart);
  const out = join(DIST, CONFIG.product, 'index.html');
  mkdirSync(join(DIST, CONFIG.product), { recursive: true });
  writeFileSync(out, html);
  const rows = ENTRIES.length + VERSIONS.length + RENAMES.length;
  const quarters = [...standing.counts.values()].filter(Boolean).length;
  console.log(`wrote index.html: ${rows} rows (${standing.aheadCount} end date set in ${quarters} quarters, `
    + `${standing.goneCount} shut down in ${standing.years.length} years, ${standing.undatedCount} no new customers, `
    + `${standing.renamed.length} renamed, ${VERSIONS.length} versions: ${versionsAhead} ahead, `
    + `${VERSIONS.length - versionsAhead - versionsUndated} past, ${versionsUndated} undated), rows with an icon ${icons.size}, `
    + `without one ${rows - icons.size} (a letter's tile), ${used.size} words, ${problems} problems`);
}

build(dayAsked(process.argv.slice(2)));
process.exit(problems ? 1 : 0);
