// The design system's build: writes its two sheets, system/index.html (the system: one base, four sets) and
// system/sounds.html (every sound of the family, played by name), from content/, locales/, config/ and the family's
// tokens, components and drawings; checks them and fails on any problem. The sounds' names are checked against what
// each product's built sound script holds; scripts/build/dist.mjs then sets that script into this app's dist/ as the
// product's build ships it. Nobody edits a built sheet by hand.
//
//   node src/apps/system/build.mjs        (or: node scripts/build/build.mjs system, which also bundles)
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { readOwnWords, usedWordKeys } from './build/locales.mjs';
import { warn, problems } from './build/problems.mjs';
import { PAGE_DIR } from './build/paths.mjs';
import { GAME_END_LINK_WORD } from './components/set/game-end/game-end.mjs';
import { REVIEW_ADDRESSES } from '../../../scripts/build/review-addresses.mjs';
import { checkSoundNames as checkSounds, listProductSoundScripts as readSoundResources } from './build/sounds.mjs';
import { writeButtonStyles } from './build/button-styles.mjs';
import { page } from './components/sheet/page/page.mjs';
import { renderSoundsSection } from './components/sounds/page/page.mjs';
import { checkPage, figuresInWords, wordsShown } from '../../../scripts/build/page-checks.mjs';
import { addRobotsMeta, readRobotsAgents } from '../../../scripts/build/robots.mjs';

const ROBOTS_AGENTS = readRobotsAgents();

const soundResources = readSoundResources();
const PAGES = { 'index.html': page, 'sounds.html': () => renderSoundsSection(soundResources) };
// the only place a figure may stand in a word is a slot: no name of the sheets holds one
const NAMES_WITH_FIGURES = [];

checkSounds(soundResources);
if (problems) process.exit(1);
figuresInWords(readOwnWords(), NAMES_WITH_FIGURES, warn);
const built = Object.fromEntries(Object.entries(PAGES).map(([name, make]) => [name, addRobotsMeta(make(), ROBOTS_AGENTS)]));
for (const [name, html] of Object.entries(built)) checkPage(html, { used: usedWordKeys, warn, name });
// The link opens a staged ceremony, so only the review sheet uses its label.
const reviewWords = REVIEW_ADDRESSES ? [] : [GAME_END_LINK_WORD];
wordsShown(readOwnWords(), usedWordKeys, warn, reviewWords);

mkdirSync(PAGE_DIR, { recursive: true });
writeButtonStyles(built['index.html']);
for (const [name, html] of Object.entries(built)) writeFileSync(join(PAGE_DIR, name), html);
const kb = (n) => (Buffer.byteLength(built[n]) / 1024).toFixed(1);
console.log(`system/index.html ${kb('index.html')} KB and system/sounds.html ${kb('sounds.html')} KB written, ${problems} problems`);
process.exit(problems ? 1 : 0);
