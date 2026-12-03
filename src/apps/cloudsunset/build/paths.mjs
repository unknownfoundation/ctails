// Where Cloud Sunset's build reads and writes: the app and its domains, the family, the built
// site, and the address the page gives the family's files.
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { FAMILY_SRC } from '../../../../scripts/build/places.mjs';

const APP = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const DATA = join(APP, 'data');
const CONFIG_DIR = join(APP, 'config');
const LOCALES = join(APP, 'locales');
const ASSETS = join(APP, 'assets');
const DRAWINGS = join(ASSETS, 'drawings');
const DIST = join(APP, 'dist');
const PAGE = 'cloudsunset';                                           // the page's folder under dist/
const FAMILY = '../family/';                                          // the family's files, addressed from the page

export { ASSETS, CONFIG_DIR, DATA, DIST, DRAWINGS, FAMILY, FAMILY_SRC, LOCALES, PAGE };
