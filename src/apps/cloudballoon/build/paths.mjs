// Where the build reads and writes, and the addresses the page writes. The page is cloudballoon/index.html under the
// site's built root (dist/), which holds the page and every file it loads (scripts/build/dist.mjs copies them).
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const APP = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const PAGE = 'cloudballoon';                                          // the page's folder under dist/
const PAGE_DIR = join(APP, 'dist', PAGE);
const FAMILY = '../family/';                                          // the family's files, addressed from the page
const ICONS = FAMILY + 'icons/';
const LOGO = FAMILY + 'logos/cloud-balloon.svg';
const HOME = 'index.html';

export { APP, PAGE, PAGE_DIR, FAMILY, ICONS, LOGO, HOME };
