// Soup builds static pages from its generated index, area and card records, configuration and locale words.
import { mkdirSync, readdirSync, statSync, unlinkSync, writeFileSync } from 'node:fs';
import { dirname, join, posix, relative, sep } from 'node:path';
import { E } from './build/html.mjs';
import { T, ownWords, used } from './build/locales.mjs';
import { warn, problems } from './build/problems.mjs';
import { DIST, HOME_PAGE, TERMS_PAGE, areaPage, cardPage } from './build/paths.mjs';
import { CONFIG } from './build/config.mjs';
import { groupOf, AREAS, EMPTY_GROUPS, HOME_AREA, SITE } from './build/content.mjs';
import { orderViews, stepsOf } from './lib/steps.mjs';
import { AREA_BRIEF, AREA_EMPTY, AREA_FULL } from './consts/content.mjs';
import { TERMS_WORD, VIEW_AREA, VIEW_CARD, VIEW_TERMS } from './consts/views.mjs';
import { page } from './components/page/page.mjs';
import { searchIndex } from './components/search/search.mjs';
import { overview } from './components/overview/overview.mjs';
import { service } from './components/service-card/service-card.mjs';
import { briefArea, emptyArea, termsView } from './components/other-areas/other-areas.mjs';
import { checkPage, figuresInWords, wordsShown } from '../../../scripts/build/page-checks.mjs';
import { buildStamp } from '../../../scripts/build/build-stamp.mjs';
import { addRobotsMeta, readRobotsAgents } from '../../../scripts/build/robots.mjs';

const ROBOTS_AGENTS = readRobotsAgents();

// what a person may want to copy is not the inside of a button or a summary longer than this
const BUTTON_WORDS_MAX = 40;
// The System sheet resolves this locale pointer when it draws its own quote example.
const SYSTEM_WORDS = ['quote.awsText'];
// The value’s form determines which label gives it context.
const SHOWN_WITH_THE_DATA = [
  'area.alsoCalled', 'credits.atkinson', 'credits.attributionLicence', 'credits.besley', 'credits.faces',
  'credits.fraunces', 'credits.fredoka', 'credits.iconsPackage', 'credits.mitLicence',
  'credits.outfit', 'credits.sourceSerif', 'format.external', 'format.figureUnit',
  'format.headingUnit', 'service.announced', 'service.closedToNew',
  'service.checkedOn', 'status.announced', 'overview.formerly',
  'credits.assetChecked', 'credits.awsGlossary',
];
// what must not be left on a page: a sample mark in sight, words of settings or credits, a link to a repository (its
// name alone as a link's words), a marker of a gap the content fills
const LEFT_BEHIND = ['class="tag', 'Download this product', 'Credits<', '>Credits', '>GitHub<', 'Star on', 'Open an issue', 'settings-open', 'areas-open', 'lifecycle entry', 'the path in the console', 'the page’s licence'];
const SITE_FOLDER = join(DIST, 'cloudsoup');
const PAGE_FILE = /\.html$/;

// the main of an area's page in the form its data takes
function areaMain(area, at) {
  switch (area.form) {
    case AREA_FULL: return overview(area, at);
    case AREA_BRIEF: return briefArea(area, at);
    case AREA_EMPTY: return emptyArea(area, at);
    default: throw new Error(`build: the area ${area.id} has the form ${area.form}, which no page draws`);
  }
}

const pageTitle = page => T('site.pageTitle', { fill: { page, site: E(SITE.name.text) } });

// every page of the site, each { at, kind, area, card, steps, title, description, main }
function pagesOfSite() {
  const views = orderViews(AREAS);
  const pages = views.map((view) => {
    if (view.kind === VIEW_AREA) {
      const at = areaPage(view.area.id);
      return { at, kind: VIEW_AREA, area: view.area, card: null, title: pageTitle(E(view.area.name.text)), main: areaMain(view.area, at) };
    }
    if (view.kind === VIEW_CARD) {
      const at = cardPage(view.area.id, view.card.id);
      return {
        at, kind: VIEW_CARD, area: view.area, card: view.card, steps: stepsOf(views, { kind: VIEW_CARD, id: view.card.id }),
        title: T('site.cardTitle', { fill: { card: E(view.card.name.text), area: E(view.area.name.text), site: E(SITE.name.text) } }), main: service(view.card, view.area, at, groupOf.get(view.card.group)),
      };
    }
    if (view.kind === VIEW_TERMS) return { at: TERMS_PAGE, kind: VIEW_TERMS, area: null, card: null, title: pageTitle(T(TERMS_WORD)), main: termsView() };
    throw new Error(`build: a view of the kind ${view.kind}, which no page draws`);
  });
  // the site's address: the overview of the area config/site.json names, its steps that overview's
  const home = { at: HOME_PAGE, kind: VIEW_AREA, area: HOME_AREA, card: null, title: pageTitle(E(HOME_AREA.name.text)), description: T('site.description'), main: areaMain(HOME_AREA, HOME_PAGE) };
  if (HOME_AREA.form !== AREA_FULL) throw new Error(`config/site.json: area ${CONFIG.area} has no overview of groups for the site's address`);
  return [home, ...pages];
}

// the pages a build wrote before, under the site's folder of dist/, each a path under the built root
function builtPages(folder) {
  return readdirSync(folder).flatMap((name) => {
    const path = join(folder, name);
    if (statSync(path).isDirectory()) return builtPages(path);
    return PAGE_FILE.test(name) ? [relative(DIST, path).split(sep).join('/')] : [];
  });
}

// the words a button or a summary of a page shows, as a reader copies them
const textOf = (s) => s.replace(/<[^>]+>/g, '').replace(/&[a-z]+;/g, ' ').replace(/\s+/g, ' ').trim();

figuresInWords(ownWords(), CONFIG.namesWithFigures, warn);
const written = new Set();
let bytes = 0;
for (const view of pagesOfSite()) {
  const html = addRobotsMeta(page(view, posix.dirname(view.at), buildStamp), ROBOTS_AGENTS);
  checkPage(html, { used, warn, name: view.at, leftBehind: LEFT_BEHIND });
  // the steps' names stand in the page; a button's or a summary's words longer than a person would copy are a problem
  for (const [, inner] of html.matchAll(/<(?:button|summary)\b[^>]*>([\s\S]*?)<\/(?:button|summary)>/g)) {
    const words = textOf(inner);
    if (words.length > BUTTON_WORDS_MAX) warn(`${view.at}: a button or summary of more than ${BUTTON_WORDS_MAX} characters: ${words.slice(0, 60)}`);
  }
  const file = join(DIST, view.at);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, html);
  written.add(view.at);
  bytes += Buffer.byteLength(html);
}
const partFolder = join(SITE_FOLDER, 'parts');
mkdirSync(partFolder, { recursive: true });
writeFileSync(join(partFolder, 'search-index.js'), `window.FamilyParts.register("search-index",${JSON.stringify(searchIndex())});\n`);
const optionalWords = [...SHOWN_WITH_THE_DATA];
if (!AREAS.some(area => area.form === AREA_EMPTY)) optionalWords.push('area.noCards');
if (!AREAS.some(area => area.form === AREA_BRIEF)) optionalWords.push('area.briefCards');
if (!AREAS.some(area => area.services.some(card => card.notes.some(note => note.ends)))) optionalWords.push('service.ends');
wordsShown(ownWords(), used, warn, [...optionalWords, ...SYSTEM_WORDS]);
// Remove output paths absent from the current page set.
let removed = 0;
for (const old of builtPages(SITE_FOLDER)) if (!written.has(old)) { unlinkSync(join(DIST, old)); removed++; }

const cards = AREAS.reduce((sum, area) => sum + area.services.length, 0);
const emptyGroups = EMPTY_GROUPS.length ? `, ${EMPTY_GROUPS.length} groups without a card left out (${EMPTY_GROUPS.join(', ')})` : '';
console.log(`cloudsoup: ${written.size} pages written (the site's address, ${AREAS.length} areas, ${cards} cards, the terms), ${removed} pages of an earlier build removed${emptyGroups}, ${(bytes / 1024).toFixed(1)} KB, ${problems} problems`);
process.exit(problems ? 1 : 0);
