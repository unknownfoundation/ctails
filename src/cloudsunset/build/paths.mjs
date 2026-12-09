// Where Cloud Sunset's build reads and writes: the app and its domains, the family, the built
// site, and the address the page gives the family's files.
import { join } from 'node:path';
import { resolveSourceRoot } from '../../../scripts/repository/source-files.mjs';
import { FAMILY_SRC } from '../../../scripts/build/places.mjs';

const SOURCE_ROOT = resolveSourceRoot(import.meta.url, 'src/apps/cloudsunset/build/paths.mjs');
const APP = join(SOURCE_ROOT, 'src/apps/cloudsunset');
const DATA = join(APP, 'data');
const CONFIG_DIR = join(APP, 'config');
const LOCALES = join(APP, 'locales');
const ASSETS = join(APP, 'assets');
const DRAWINGS = join(ASSETS, 'drawings');
const DIST = join(APP, 'dist');
const PAGE = 'cloudsunset';                                           // the page's folder under dist/
const FAMILY = '../family/';                                          // the family's files, addressed from the page

export { SOURCE_ROOT, CONFIG_DIR, DATA, DIST, DRAWINGS, FAMILY, FAMILY_SRC, LOCALES, PAGE };
