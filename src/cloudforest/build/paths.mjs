// Where the build reads and writes, and the addresses the pages write. The pages are cloudforest/index.html and
// cloudforest/deck.html under the site's built root (dist/), which holds them and every file they load
// (scripts/build/dist.mjs copies them).
import { join } from 'node:path';
import { resolveSourceRoot } from '../../../scripts/repository/source-files.mjs';
import { FAMILY_SRC } from '../../../scripts/build/places.mjs';

const SOURCE_ROOT = resolveSourceRoot(import.meta.url, 'src/cloudforest/build/paths.mjs');
const APP = join(SOURCE_ROOT, 'src/cloudforest');
const PAGE = 'cloudforest';                                           // the pages' folder under dist/
const PAGE_DIR = join(SOURCE_ROOT, 'src/apps', PAGE, 'dist', PAGE);
const FAMILY = '../family/';                                          // the family's files, addressed from the pages
const ICONS = FAMILY + 'icons/';
const PORTRAITS = FAMILY + 'animals/';
const LOGO = FAMILY + 'logos/cloud-forest.svg';

export { SOURCE_ROOT, APP, PAGE, PAGE_DIR, FAMILY_SRC, FAMILY, ICONS, PORTRAITS, LOGO };
