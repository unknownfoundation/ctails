// Where the build reads and writes, and the paths of the site's pages and files under the built root (dist/), which
// holds every page and every file they load (scripts/build/dist.mjs copies them): the site's address, a page an area,
// a page a card, the page of terms. A page addresses any of them relative to itself, through the family's one maker of
// addresses.
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { buildAddress, makeDomId } from '../../../family/lib/addresses.mjs';

const APP = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const DIST = join(APP, 'dist');
const SITE_FOLDER = 'cloudsoup';
const PAGE_FILE = 'index.html';
// the site's address, which opens the area config/site.json names
const HOME_PAGE = `${SITE_FOLDER}/${PAGE_FILE}`;
const TERMS_PAGE = `${SITE_FOLDER}/terms/${PAGE_FILE}`;
const SUNSET_PAGE = `cloudsunset/${PAGE_FILE}`;
// the site's bundles and the family's files, by their paths under the built root
const STYLESHEET = `${SITE_FOLDER}/cloudsoup.css`;
const SCRIPT = `${SITE_FOLDER}/app.js`;
const PRESS_SOUND = 'family/sound/press.js';
const FONTS = 'family/fonts/fonts.css';
const LOGO = 'family/logos/cloud-soup.svg';
const AWS_ICONS = 'family/icons/aws';
const ANCHOR_MARK = '#';

const areaPage = (area) => `${SITE_FOLDER}/${area}/${PAGE_FILE}`;
const cardPage = (area, service) => `${SITE_FOLDER}/${area}/${service}/${PAGE_FILE}`;
const awsIcon = (file) => `${AWS_ICONS}/${file}`;

// the address of a page or a file under the built root, from the page at `at`; `anchor` a data id, written as its DOM
// id. A place on the page itself is its anchor alone, so the page moves to it without loading again.
function addressFrom(at, path, anchor = null) {
  if (path === at && anchor !== null) return ANCHOR_MARK + makeDomId(anchor);
  return buildAddress({ page: path, from: at, anchor });
}

export {
  APP, DIST, FONTS, HOME_PAGE, LOGO, PRESS_SOUND, SCRIPT, STYLESHEET, SUNSET_PAGE,
  TERMS_PAGE, addressFrom, areaPage, awsIcon, cardPage,
};
