// Sheet rendering takes licence addresses and sound measurements from its configuration.
import { openSourceFiles } from '../../../../scripts/repository/source-files.mjs';
import { join } from 'node:path';
import { SOURCE_ROOT, APP, FAMILY_SRC, sourceOf } from './paths.mjs';

const BALLOON = 'cloudballoon';
const FOREST = 'cloudforest';

const { note, ...soundMeasurement } = JSON.parse(openSourceFiles(SOURCE_ROOT).read(join(APP, 'config', 'sounds.json'), 'utf8'));

const aboutLinks = JSON.parse(openSourceFiles(SOURCE_ROOT).read(join(APP, 'config', 'about.json'), 'utf8'));

const readProductConfig = (product, ...file) => JSON.parse(openSourceFiles().read(join(sourceOf(product), 'config', ...file), 'utf8'));
const pressSoundSettings = JSON.parse(openSourceFiles().read(join(FAMILY_SRC, 'config', 'sounds.json'), 'utf8'));
const balloonSoundSettings = readProductConfig(BALLOON, 'sounds.json');
const balloonQuizRules = readProductConfig(BALLOON, 'rules', 'quiz.json');
const forestSiteSettings = readProductConfig(FOREST, 'site.json');

export { aboutLinks, soundMeasurement, pressSoundSettings, balloonSoundSettings, balloonQuizRules, forestSiteSettings, readProductConfig };
