// Sheet rendering takes licence addresses and sound measurements from its configuration.
import { openSourceFiles } from '../../../../scripts/repository/source-files.mjs';
import { join } from 'node:path';
import { SOURCE_ROOT, APP, FAMILY_SRC, sourceOf } from './paths.mjs';

const BALLOON = 'cloudballoon';
const FOREST = 'cloudforest';

const { note, ...MEASURE } = JSON.parse(openSourceFiles(SOURCE_ROOT).read(join(APP, 'config', 'sounds.json'), 'utf8'));

const ABOUT_LINKS = JSON.parse(openSourceFiles(SOURCE_ROOT).read(join(APP, 'config', 'about.json'), 'utf8'));

const productConfig = (product, ...file) => JSON.parse(openSourceFiles().read(join(sourceOf(product), 'config', ...file), 'utf8'));
const familyPress = JSON.parse(openSourceFiles().read(join(FAMILY_SRC, 'config', 'sounds.json'), 'utf8'));
const balloonSounds = productConfig(BALLOON, 'sounds.json');
const balloonRules = productConfig(BALLOON, 'rules', 'quiz.json');
const forestSettings = productConfig(FOREST, 'site.json');

export { ABOUT_LINKS, MEASURE, familyPress, balloonSounds, balloonRules, forestSettings, productConfig };
