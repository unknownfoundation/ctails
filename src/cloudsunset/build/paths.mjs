// Where Cloud Sunset's build reads and writes: the app and its domains, the family, the built
// site, and the address the page gives the family's files.
import { join } from 'node:path';
import { resolveSourceRoot } from '../../../scripts/repository/source-files.mjs';
import { FAMILY_SRC as SHARED_SOURCE_FOLDER } from '../../../scripts/build/places.mjs';

const SOURCE_ROOT = resolveSourceRoot(import.meta.url, 'src/cloudsunset/build/paths.mjs');
const APP = join(SOURCE_ROOT, 'src/cloudsunset');
const DATA_FOLDER = join(SOURCE_ROOT, 'data/cloudsunset');
const CONFIG_FOLDER = join(APP, 'config');
const LOCALES_FOLDER = join(APP, 'locales');
const ASSETS = join(APP, 'assets');
const DRAWINGS_FOLDER = join(ASSETS, 'drawings');
const OUTPUT_FOLDER = join(SOURCE_ROOT, 'src/apps/cloudsunset/dist');
const PRODUCT_ID = 'cloudsunset';                                           // the page's folder under dist/
const SHARED_ADDRESS = '../family/';                                          // the family's files, addressed from the page

export { SOURCE_ROOT, CONFIG_FOLDER, DATA_FOLDER, OUTPUT_FOLDER, DRAWINGS_FOLDER, SHARED_ADDRESS, SHARED_SOURCE_FOLDER, LOCALES_FOLDER, PRODUCT_ID };
