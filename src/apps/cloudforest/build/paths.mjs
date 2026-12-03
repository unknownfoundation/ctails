// Where the build reads and writes, and the addresses the pages write. The pages are cloudforest/index.html and
// cloudforest/deck.html under the site's built root (dist/), which holds them and every file they load
// (scripts/build/dist.mjs copies them).
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { FAMILY_SRC } from '../../../../scripts/build/places.mjs';

const APP = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const PAGE = 'cloudforest';                                           // the pages' folder under dist/
const PAGE_DIR = join(APP, 'dist', PAGE);
const FAMILY = '../family/';                                          // the family's files, addressed from the pages
const ICONS = FAMILY + 'icons/';
const PORTRAITS = FAMILY + 'animals/';
const LOGO = FAMILY + 'logos/cloud-forest.svg';

export { APP, PAGE, PAGE_DIR, FAMILY_SRC, FAMILY, ICONS, PORTRAITS, LOGO };
