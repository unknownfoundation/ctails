// Where Cloud Sunset's build reads and writes: the app and its domains, the shared folder, the built
// site, and the address the page gives the shared files.
import { join } from 'node:path';
import { resolveSourceRoot } from '../../../scripts/repository/source-files.mjs';
import { CROSS_PRODUCT_ROOT as CROSS_PRODUCT_SOURCE_FOLDER } from '../../../scripts/build/places.mjs';

const SOURCE_ROOT = resolveSourceRoot(import.meta.url, 'src/cloudsunset/build/paths.mjs');
const APP = join(SOURCE_ROOT, 'src/cloudsunset');
const DATA_FOLDER = join(SOURCE_ROOT, 'data/cloudsunset');
const CONFIG_FOLDER = join(APP, 'config');
const LOCALES_FOLDER = join(APP, 'locales');
const ASSETS = join(APP, 'assets');
const DRAWINGS_FOLDER = join(ASSETS, 'drawings');
const OUTPUT_FOLDER = join(SOURCE_ROOT, 'dist');
const PRODUCT_ID = 'cloudsunset';                                           // the page's folder under dist/
const CROSS_PRODUCT_ADDRESS = '../shared/';                                          // the shared files, addressed from the page

export { SOURCE_ROOT, CONFIG_FOLDER, DATA_FOLDER, OUTPUT_FOLDER, DRAWINGS_FOLDER, CROSS_PRODUCT_ADDRESS, CROSS_PRODUCT_SOURCE_FOLDER, LOCALES_FOLDER, PRODUCT_ID };
