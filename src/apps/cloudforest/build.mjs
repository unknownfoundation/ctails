// Forest renders its pages from the locale words, review records and gameplay settings. The build uses no clock.
import {NUMBER_KIND} from '../../cloudforest/engine/deck/deck-vocabulary.mjs';
import {doPicksMatchVerdict,exactPicks} from './lib/draw-cards.mjs';
import {countFlashBoards} from '../../cloudforest/engine/games/flash-supply.mjs';
import { openSourceFiles } from '../../../scripts/repository/source-files.mjs';
import { requireWebSearchRules } from '../../../scripts/build/web-search-words.mjs';
import { constants, gzipSync } from 'node:zlib';
import { writeFileSync, mkdirSync, rmSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { ownWords, used } from '../../cloudforest/build/locales.mjs';
import { warn, problems } from '../../../scripts/build/problems.mjs';
import { SOURCE_ROOT, APP, PAGE_DIR } from '../../cloudforest/build/paths.mjs';
import { renderServiceLetterTile } from '../../cloudforest/build/drawings.mjs';
import { SERVICES } from '../../cloudforest/build/content.mjs';
import { readCardSuit, suitWord, cardChoiceLabel, JOKER_KIND_ID } from '../../cloudforest/engine/deck/deck-vocabulary.mjs';
import { CONFIG, SOUNDS } from '../../cloudforest/build/config.mjs';
import { pages, parts } from './components/shared/page/page.mjs';
import { endReviews } from '../../cloudforest/build/end-reviews.mjs';
import { reviewTables } from '../../cloudforest/build/table-reviews.mjs';
import { boardReviews } from '../../cloudforest/build/board-review-parts.mjs';
import * as states from './consts/states.mjs';
import { GAME_FLASH } from './consts/games.mjs';
import { ANSWERS_ALOUD } from './consts/seats.mjs';
import { E, escapeHtml } from '../../../scripts/build/escape.mjs';
import { resolveAceReasonWordKey } from '../../cloudforest/engine/deck/ace-reason.mjs';
import { GAME } from '../../cloudforest/engine/offer.mjs';
import { focusAfterTableAction } from '../../cloudforest/managers/table/table-focus.mjs';
import { boardView } from '../../cloudforest/views/table/board-view.mjs';
import { collectBoard } from '../../cloudforest/views/table/collect-board.mjs';
import { lastCardBoard } from '../../cloudforest/views/table/last-card-board.mjs';
import { ladderBoard } from '../../cloudforest/views/table/ladder-board.mjs';
import { flashBoard } from '../../cloudforest/views/table/flash-board.mjs';
import { checkPage, figuresInWords, wordsShown } from '../../../scripts/build/page-checks.mjs';
import { soundScript, soundsPlayed } from '../../../scripts/build/sound.mjs';
import { requireServiceIconAsset } from '../../../scripts/build/service-icon.mjs';
import { resolveParts } from '../../../scripts/build/parts.mjs';
import { ROOT } from '../../../scripts/build/places.mjs';
import { renderScreenStyles } from '../../../scripts/build/css.mjs';
import { buildStamp } from '../../../scripts/build/build-stamp.mjs';
import { addRobotsMeta, readRobotsAgents } from '../../../scripts/build/robots.mjs';

import { REVIEW_ADDRESSES, REVIEW_CASES_FILE } from '../../../scripts/build/review-addresses.mjs';

requireWebSearchRules();

const ROBOTS_AGENTS = readRobotsAgents();

// The system’s choice specimen reads these words from Forest’s locale.
const NOT_IN_SIGHT = ['hint.none','question.owner'];

function buildPageParts() {
  const contents = parts();
  const reviewStates = JSON.parse(openSourceFiles(SOURCE_ROOT).read(join(APP, 'pages.json'))).states;
  const addresses=[...reviewStates,...(REVIEW_ADDRESSES?endReviews.map(({state})=>({page:'cloudforest/index.html',state})):[])];
  Object.assign(contents, reviewTables(addresses));
  const flashPositions=boardReviews(addresses.filter(row=>new URLSearchParams(row.state).get('game')===GAME.flash))['review-flash'];
  contents['review-flash']=gzipSync(JSON.stringify(flashPositions),{level:constants.Z_BEST_COMPRESSION}).toString('base64');
  return contents;
}

function writeDeferredIcons(contents, manifest) {
  const deferredIcons = new Set();
  function collectIcons(value) {
    if (typeof value === 'string') {
      for (const [, path] of value.matchAll(/<img\b[^>]*\ssrc="\.\.\/(family\/icons\/[^"#?]+\.svg)"/g)) deferredIcons.add(path);
    } else if (value && typeof value === 'object') Object.values(value).forEach(collectIcons);
  }
  collectIcons(contents);
  for (const { id, icon, iconFile, iconLetter } of SERVICES) {
    const path = 'family/icons/' + icon + '.svg';
    if (!deferredIcons.has(path)) continue;
    if (iconFile !== null) requireServiceIconAsset(join(APP, '../../..'), iconFile, id);
    if (iconLetter !== null) {
      const file = join(PAGE_DIR, '..', path);
      mkdirSync(dirname(file), { recursive: true });
      writeFileSync(file, renderServiceLetterTile(iconLetter));
    }
  }
  writeFileSync(join(PAGE_DIR, manifest.dist.deferredFiles), JSON.stringify([...deferredIcons].sort()) + '\n');
}

function writePageParts(contents) {
  const folder = join(PAGE_DIR, 'parts');
  mkdirSync(folder, { recursive: true });
  for (const [name, content] of Object.entries(contents)) {
    const registration = 'window.FamilyParts.register(' + JSON.stringify(name) + ',' + JSON.stringify(content) + ');\n';
    writeFileSync(join(folder, name + '.js'), registration);
  }
}

function checkRenderedWords(built,contents) {
  const labels = new Set();
  function checkPageMarkup(name, html) {
    for (const key of checkPage(html, { used, warn, name })) labels.add(key);
  }
  for (const [name, html] of Object.entries(built)) checkPageMarkup(name, html);
  const shell = built['index.html'];
  for (const game of CONFIG.games) {
    checkPageMarkup(game, shell + contents.table.art + contents.table.board + contents.table.cover + contents['rules-' + game]);
  }
  checkPageMarkup('question', contents['game-last-card'].markup + contents['game-last-card'].pieces.timer);
  checkPageMarkup('end', shell + contents.end.markup);
  wordsShown(ownWords(), used, warn, NOT_IN_SIGHT);
  return labels;
}

figuresInWords(ownWords(), CONFIG.namesWithFigures, warn);
const built = Object.fromEntries(Object.entries(pages({reviewAddresses:REVIEW_ADDRESSES, buildStamp})).map(([name, html]) => [name, addRobotsMeta(html, ROBOTS_AGENTS)]));
const contents = buildPageParts();
const manifest = JSON.parse(openSourceFiles(SOURCE_ROOT).read(join(APP, 'build.json')));
const partFiles = resolveParts(ROOT, 'cloudforest', manifest.parts).files.map(file => file.name);
if (Object.keys(contents).sort().join() !== partFiles.sort().join()) warn('The built parts differ from the manifest');

mkdirSync(PAGE_DIR, { recursive: true });
const labels = checkRenderedWords(built,contents);

// the sound, one file that plays alone (the design system's sheet of sounds loads it as it is): the family's sound with
// this site's settings; every sound the page's script plays, by its name or by a constant that holds it, is one the
// settings hold
soundsPlayed(join(APP, 'features'), SOUNDS, warn, SOURCE_ROOT);
const sound = soundScript({ title: "Cloud Forest's sound", settings: SOUNDS, api: 'ForestSound' });

if (!problems) {
  if (!REVIEW_ADDRESSES) rmSync(join(PAGE_DIR,REVIEW_CASES_FILE),{force:true});
  writeDeferredIcons(contents,manifest);
  // The classic view script can load from a file URL. These same render functions run in the page-entry tests.
  const views = {'last-card':lastCardBoard,collect:collectBoard,ladder:ladderBoard,flash:flashBoard};
  const browserViews = Object.entries(views).map(([id,render]) => JSON.stringify(id) + ':' + render.toString()).join(',\n');
  const bindings = Object.entries({...states,ANSWERS_ALOUD,GAME_FLASH,GAME,JOKER_KIND_ID,NUMBER_KIND}).map(([key,value]) => 'const '+key+'='+JSON.stringify(value)+';').join('\n');
  const readBrowserModuleBodies = paths => paths.map(path =>
    openSourceFiles().read(join(ROOT,path+'.mjs'),'utf8').replace(/^import [^\n]*\n/gm,'').replace(/^export /gm,'')).join('\n');
  const sourceCode = readBrowserModuleBodies(['src/family/components/source-links/web-search-config','src/family/components/source-links/web-search',
    'src/family/lib/source-addresses','src/family/lib/source-policy',
    'src/family/components/source-links/source-links','src/family/components/source-links/web-search-link','src/apps/cloudforest/lib/source-topic','src/apps/cloudforest/lib/hands','src/apps/cloudforest/lib/last-card-effect','src/apps/cloudforest/components/table/game-collect/collect-face',
    'src/apps/cloudforest/components/shared/card/area-card-caption','src/apps/cloudforest/components/shared/card/last-card-face']);
  const sceneCode=readBrowserModuleBodies(['src/apps/cloudforest/lib/table-scene']);
  const browserScene=`function({decksLeft:countDecksLeft,collectStandings:buildCollectStandings,rankedReportRows:buildRankedReportRows,places:assignPlaces,QUESTION_PHASE,tableOwlKey:findOwlPromptKey}) {
${sceneCode}
return buildScene;
}`;
  const layoutCode=readBrowserModuleBodies(['screen-class','managers/scene/screen-binding','laid-tilt','seat-measurements'].map(name=>'src/apps/cloudforest/features/'+name)
    .concat(manifest.scripts.deferredLayoutParts.map(path=>path.slice(0,-'.mjs'.length))));
  const scheduledCode = readBrowserModuleBodies(['table-rank','game-last-card','game-ladder','game-flash'].map(name=>'src/apps/cloudforest/lib/'+name));
  const browserScheduled = `function ({GAME,clockwiseSeat,handZone,prepareRankedGame,
  flashBoardQuestions:selectFlashBoardQuestions,flashBoardSize:findFlashBoardSize,prepareFlash}) {
${scheduledCode}
return {[GAME.lastCard]:lastCardGame,ladder:ladderGame,ladderWeight:findLadderWeight,flash:flashGame,flashPoints:calculateFlashPoints};
}`;
  writeFileSync(join(PAGE_DIR,'board-views.js'),'(() => {\n'+bindings+'\n'+escapeHtml+'\n'+sourceCode+'\n'+exactPicks+'\n'+doPicksMatchVerdict+'\n'+countFlashBoards+'\n'+resolveAceReasonWordKey+'\nconst readCardSuit='+readCardSuit+';\nconst suitWord='+suitWord+';\n'+cardChoiceLabel+'\nconst layout = (() => {\n'+layoutCode+'\nreturn {deckSpotlight:calculateDeckSpotlight,findSeatsKey:buildSeatCountKey,handSpotlight:calculateHandSpotlight,layoutTable,seatMeasurements:measureSeats,tableLights:calculateTableLights};\n})();\nwindow.ForestBoards = {scene:'+browserScene+',focusAfterTableAction:'+focusAfterTableAction.toString()+',layout,renderLastCardFace,numberLastCardCopies,collectFace,collectAim,escape:'+E.toString()+',view:'+boardView.toString()+',scheduled:'+browserScheduled+',render:{'+browserViews+'}};\n})();\n');
  writePageParts(contents);
  for (const [file, sheet] of renderScreenStyles(manifest, ROOT)) writeFileSync(join(PAGE_DIR, file), sheet);
  for (const [page, html] of Object.entries(built)) writeFileSync(join(PAGE_DIR, page), html);
  writeFileSync(join(PAGE_DIR, 'sound.js'), sound);
}
const formatKibibytes = (html) => (Buffer.byteLength(html) / 1024).toFixed(1);
console.log(`cloudforest: ${Object.entries(built).map(([pageName, html]) => `${pageName} ${formatKibibytes(html)} KB`).join(', ')} written, ${labels.size} words in sight, ${problems} problems`);
process.exit(problems ? 1 : 0);
