// Where the build reads and writes, and the addresses the page writes. The page is cloudballoon/index.html under the
// site's built root (dist/), which holds the page and every file it loads (scripts/build/dist.mjs copies them).
import { join } from 'node:path';
import { resolveSourceRoot } from '../../../scripts/repository/source-files.mjs';

const SOURCE_ROOT = resolveSourceRoot(import.meta.url, 'src/cloudballoon/build/paths.mjs');
const SITE_SOURCE_FOLDER = join(SOURCE_ROOT, 'src/cloudballoon');
const PRODUCT_ID = 'cloudballoon';                                          // the page's folder under dist/
const OUTPUT_FOLDER = join(SOURCE_ROOT, 'src/apps', PRODUCT_ID, 'dist', PRODUCT_ID);
const SHARED_ADDRESS = '../family/';                                          // the family's files, addressed from the page
const ICON_ADDRESS = SHARED_ADDRESS + 'icons/';
const LOGO_ADDRESS = SHARED_ADDRESS + 'logos/cloud-balloon.svg';
const HOME_ADDRESS = 'index.html';

export { SOURCE_ROOT, SITE_SOURCE_FOLDER, PRODUCT_ID, OUTPUT_FOLDER, SHARED_ADDRESS, ICON_ADDRESS, LOGO_ADDRESS, HOME_ADDRESS };
