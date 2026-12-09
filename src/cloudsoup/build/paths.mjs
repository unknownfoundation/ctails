// Where the build reads and writes, and the paths of the site's pages and files under the built root (dist/), which
// holds every page and every file they load (scripts/build/dist.mjs copies them): the site's address, a page an area,
// a page a card. A page addresses any of them relative to itself, through the family's one maker of
// addresses.
import { join } from 'node:path';
import { resolveSourceRoot } from '../../../scripts/repository/source-files.mjs';

import { buildAddress, makeDomId } from '../../family/lib/addresses.mjs';

const SOURCE_ROOT = resolveSourceRoot(import.meta.url, 'src/cloudsoup/build/paths.mjs');
const SITE_SOURCE_FOLDER = join(SOURCE_ROOT, 'src/cloudsoup');
const OUTPUT_FOLDER = join(SOURCE_ROOT, 'src/apps/cloudsoup/dist');
const SITE_FOLDER = 'cloudsoup';
const PAGE_FILE = 'index.html';
const HOME_PAGE = `${SITE_FOLDER}/${PAGE_FILE}`;
const SUNSET_PAGE = `cloudsunset/${PAGE_FILE}`;
const STYLESHEET_PATH = `${SITE_FOLDER}/cloudsoup.css`;
const SCRIPT_PATH = `${SITE_FOLDER}/app.js`;
const PRESS_SOUND_PATH = 'family/sound/press.js';
const FONTS_STYLESHEET_PATH = 'family/fonts/fonts.css';
const LOGO_PATH = 'family/logos/cloud-soup.svg';
const AWS_ICONS = 'family/icons/aws';
const ANCHOR_MARK = '#';

const buildAreaPagePath = (area) => `${SITE_FOLDER}/${area}/${PAGE_FILE}`;
const buildCardPagePath = (area, service) => `${SITE_FOLDER}/${area}/${service}/${PAGE_FILE}`;
const buildAwsIconPath = (file) => `${AWS_ICONS}/${file}`;

// Use a bare fragment on the current page so navigation preserves its document and focus.
function buildRelativeAddress(pagePath, path, anchor = null) {
  if (path === pagePath && anchor !== null) return ANCHOR_MARK + makeDomId(anchor);
  return buildAddress({ page: path, from: pagePath, anchor });
}

export {
  SOURCE_ROOT, SITE_SOURCE_FOLDER, OUTPUT_FOLDER, FONTS_STYLESHEET_PATH, HOME_PAGE, LOGO_PATH, PRESS_SOUND_PATH, SCRIPT_PATH, STYLESHEET_PATH, SUNSET_PAGE,
  buildRelativeAddress, buildAreaPagePath, buildAwsIconPath, buildCardPagePath,
};
