// Where the build reads and writes, and the addresses the pages write. The pages are cloudforest/index.html and
// cloudforest/deck.html under the site's built root (dist/), which holds them and every file they load
// (scripts/build/dist.mjs copies them).
import { join } from 'node:path';
import { resolveSourceRoot } from '../../../scripts/repository/source-files.mjs';
import { CROSS_PRODUCT_ROOT } from '../../../scripts/build/places.mjs';

const SOURCE_ROOT = resolveSourceRoot(import.meta.url, 'src/cloudforest/build/paths.mjs');
const APP = join(SOURCE_ROOT, 'src/cloudforest');
const PAGE = 'cloudforest';                                           // the pages' folder under dist/
const PAGE_DIR = join(SOURCE_ROOT, 'dist', PAGE);
const CROSS_PRODUCT_ADDRESS = '../shared/';                                          // the shared files, addressed from the pages
const ICONS = CROSS_PRODUCT_ADDRESS + 'icons/';
const PORTRAITS = CROSS_PRODUCT_ADDRESS + 'animals/';
const LOGO = CROSS_PRODUCT_ADDRESS + 'logos/cloud-forest.svg';

export { SOURCE_ROOT, APP, PAGE, PAGE_DIR, CROSS_PRODUCT_ROOT, CROSS_PRODUCT_ADDRESS, ICONS, PORTRAITS, LOGO };
