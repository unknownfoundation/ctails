// What sets the page: config/site.json (the area it draws, its panels, the order of the sections of a card's Rules and
// Cost, the names allowed to hold a figure in a word).
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { APP } from './paths.mjs';

const CONFIG = JSON.parse(readFileSync(join(APP, 'config', 'site.json'), 'utf8'));

export { CONFIG };
