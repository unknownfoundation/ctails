// Builds the static reading and one independently loadable, checked part per public area.
import { openSourceFiles } from '../../../scripts/repository/source-files.mjs';
import { requireWebSearchRules } from '../../../scripts/build/web-search-words.mjs';
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';
import { resolveParts } from '../../../scripts/build/parts.mjs';
import { ROOT } from '../../../scripts/build/places.mjs';
import { ownWords, used } from '../../cloudballoon/build/locales.mjs';
import { warn, problems } from './build/problems.mjs';
import { SOURCE_ROOT, APP, PAGE_DIR } from '../../cloudballoon/build/paths.mjs';
import { CONFIG, SOUNDS } from '../../cloudballoon/build/config.mjs';
import { cardKey } from './components/question/question-view.mjs';
import { AREA_NAMES, GROUPS, partIds, pool, SERVICES } from './build/content.mjs';
import { page } from './components/page/page.mjs';
import { checkPage, figuresInWords, wordsShown } from '../../../scripts/build/page-checks.mjs';
import { soundScript, soundsPlayed } from '../../../scripts/build/sound.mjs';
import { buildStamp } from '../../../scripts/build/build-stamp.mjs';
import { addRobotsMeta, readRobotsAgents } from '../../../scripts/build/robots.mjs';

requireWebSearchRules();

const ROBOTS_AGENTS = readRobotsAgents();

// System still reads these three Balloon words for its component examples.
const SYSTEM_WORDS = ['link.card', 'question.pickTwo'];
const AREA_NOTICE_WORDS = ['home.noQuestions', 'home.listNext', 'home.listLast'];

// The field order is part of the published gzip bytes and their loader checksums.
function partQuestion({ id, family, choice_kind, difficulty, band, situation, ask, rests_on, services, choices, thread, field, area, group, groupPosition, kind }) {
  return {
    id, family, choice_kind, difficulty, band, situation, ask, rests_on, services,
    choices: choices.map(({ id, subject, is_right, text, statement, difference, facts }) =>
      ({ id, subject, is_right, text, statement, difference, facts })),
    thread: thread.map(({ pointer, card, pages, checked_on }) => ({ pointer, card, pages, checked_on })),
    field, area, group, groupPosition, kind,
  };
}

figuresInWords(ownWords(), CONFIG.namesWithFigures, warn);
// Keep the source templates indented. A newline already separates these tags in the shipped page.
const html = addRobotsMeta(page(buildStamp).replace(/>\n[ \t]+</g, '>\n<'), ROBOTS_AGENTS);
checkPage(html, { used, warn });
wordsShown(ownWords(), used, warn, [...AREA_NOTICE_WORDS, ...SYSTEM_WORDS]);
// the sound, one file that plays alone (the design system's sheet of sounds loads it as it is): the family's sound with
// this site's settings; every sound the page's script plays is one the settings hold
soundsPlayed(join(APP, 'features'), SOUNDS, warn, SOURCE_ROOT);
const sound = soundScript({ title: "Cloud Balloon's sound", settings: SOUNDS, api: 'BalloonSound' });

const manifest = JSON.parse(openSourceFiles(SOURCE_ROOT).read(join(APP, 'build.json')));
const declared = resolveParts(ROOT, 'cloudballoon', manifest.parts);
if (partIds.slice().sort().join() !== declared.files.map(file => file.name).sort().join()) warn('Declared build parts differ from generated quiz area IDs');
if (!problems) {
  const folder = join(PAGE_DIR, 'parts');
  mkdirSync(folder, { recursive: true });
  for (const id of partIds) {
    const { questions } = pool.parts[id];
    const serviceIds = new Set(questions.flatMap(q => [
      ...q.services.map(service => cardKey({ area: q.area, service })),
      ...q.thread.filter(line => line.card.area !== null).map(line => cardKey(line.card)),
    ]));
    const services = Object.fromEntries([...serviceIds].map(key => {
      const { name, field, href, icon, reportName, reportField } = SERVICES[key];
      if (icon === undefined) return [key, { name, field, href, iconSrc: null }];
      const image = icon && openSourceFiles(SOURCE_ROOT).read(join(APP, '../../family/assets/icons/aws', icon));
      const iconSrc = image ? 'data:image/svg+xml;base64,' + image.toString('base64') : null;
      return [key, { name, field, icon, iconSrc, href, reportName, reportField }];
    }));
    const groups = Object.fromEntries(Object.entries(GROUPS).filter(([, group]) => group.area === id));
    const bytes = gzipSync(JSON.stringify({ id, areaName: AREA_NAMES[id], groups, questions: questions.map(partQuestion), services }));
    const script = 'window.FamilyParts.register(' + JSON.stringify(id) + ',' + JSON.stringify(bytes.toString('base64')) + ');\n';
    writeFileSync(join(folder, id + '.js'), script);
    console.log(id + ': ' + questions.length + ' questions, ' + Buffer.byteLength(script) + ' bytes');
  }
  writeFileSync(join(PAGE_DIR, 'index.html'), html);
  writeFileSync(join(PAGE_DIR, 'sound.js'), sound);
}
const publicAreas = pool.areas.filter(area => pool.rows.includes(area.id));
console.log('cloudballoon: ' + publicAreas.length + ' areas, ' + publicAreas.reduce((sum, area) => sum + area.ids.length, 0) + ' questions, ' + Buffer.byteLength(html) + ' HTML bytes, ' + problems + ' problems');
process.exit(problems ? 1 : 0);
