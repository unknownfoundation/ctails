// Where the build reads and writes, and the addresses the page writes. The page is cloudballoon/index.html under the
// site's built root (dist/), which holds the page and every file it loads (scripts/build/dist.mjs copies them).
import { join } from 'node:path';
import { resolveSourceRoot } from '../../../scripts/repository/source-files.mjs';

const SOURCE_ROOT = resolveSourceRoot(import.meta.url, 'src/apps/cloudballoon/build/paths.mjs');
const APP = join(SOURCE_ROOT, 'src/apps/cloudballoon');
const PAGE = 'cloudballoon';                                          // the page's folder under dist/
const PAGE_DIR = join(APP, 'dist', PAGE);
const FAMILY = '../family/';                                          // the family's files, addressed from the page
const ICONS = FAMILY + 'icons/';
const LOGO = FAMILY + 'logos/cloud-balloon.svg';
const HOME = 'index.html';

export { SOURCE_ROOT, APP, PAGE, PAGE_DIR, FAMILY, ICONS, LOGO, HOME };
