// Where the build reads and writes, and the addresses the sheets write. The sheets are system/index.html and
// system/sounds.html under the app's built root (dist/), which holds them and every file they load
// (scripts/build/dist.mjs copies the files a page names, and those build.json's `dist` part lists).
import { join } from 'node:path';
import { resolveSourceRoot } from '../../../../scripts/repository/source-files.mjs';
import { ROOT, FAMILY_SRC } from '../../../../scripts/build/places.mjs';
import { PRESS } from '../../../../scripts/build/sound.mjs';

const SOURCE_ROOT = resolveSourceRoot(import.meta.url, 'src/apps/system/build/paths.mjs');
const APP = join(SOURCE_ROOT, 'src/apps/system');
const APPS = join(ROOT, 'src/apps');
const PAGE_DIR = join(APP, 'dist', 'system');
const FAMILY = '../family/';                           // the family's files, addressed from a sheet
const ICONS = FAMILY + 'icons/';
const LOGOS = FAMILY + 'logos/';
const ANIMALS = FAMILY + 'animals/';
const PRESS_SCRIPT = `../${PRESS.at}`;   // the family's press, where every built site holds it
const STYLES = 'system.css';
const SCRIPT = 'system.js';

// a product's own built folder (its sound script, its bundled stylesheet), and the address a sheet loads it by
const sourceOf = (site) => join(APPS, site);
const builtOf = (site) => join(sourceOf(site), 'dist', site);
const addressOf = (site, file) => `../${site}/${file}`;

export { SOURCE_ROOT, APP, PAGE_DIR, FAMILY_SRC, FAMILY, ICONS, LOGOS, ANIMALS, PRESS_SCRIPT, STYLES, SCRIPT, sourceOf, builtOf, addressOf };
