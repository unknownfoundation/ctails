// What sets the page: config/site.json (the quiz the page draws, the names allowed to hold a figure in a word) and the
// sound's settings, config/sounds.json (the volume, the limiter, each sound's kind, pitches and level). The quiz's
// rules, config/rules/quiz.json, are read by rules.mjs alone.
import { openSourceFiles } from '../../../scripts/repository/source-files.mjs';
import { join } from 'node:path';
import { SOURCE_ROOT, APP } from './paths.mjs';

const read = (...path) => JSON.parse(openSourceFiles(SOURCE_ROOT).read(join(APP, 'config', ...path), 'utf8'));
const CONFIG = read('site.json');
const SOUNDS = read('sounds.json');
const REVIEW = read('review.json');

export { CONFIG, REVIEW, SOUNDS };
