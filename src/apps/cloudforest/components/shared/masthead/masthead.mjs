// The masthead: the logo and "Cloud Forest", large on "Choose a game" (the page's h1, its logo drawn into the page from
// the family's file by scripts/build/logo.mjs, so its star can move), small on the table (no link: leaving a game asks
// first) and on the deck's sheet (a link home).
import { logoParts } from '../../../../../../scripts/build/logo.mjs';
import { T } from '../../../build/locales.mjs';
import { drawing } from '../../../build/drawings.mjs';
import { LOGO } from '../../../build/paths.mjs';
import { warn } from '../../../build/problems.mjs';

// the size, in px, of the small masthead's logo
const SMALL_LOGO = 40;
// where the family's logo holds its star: the part the large masthead turns
const STAR = '<path class="fine" fill="#efbf55" d="M54 4';

function logoInline() {
  const parts = logoParts('cloud-forest', STAR);
  if (!parts) { warn('the logo cloud-forest.svg has no star where the build looks for it'); return ''; }
  return drawing('masthead-logo', { logo: parts[0], star: parts[1] });
}

const words = (star = '') => `<span class="mh-name"><span class="mh-cloud" data-label="masthead.cloud">${T('masthead.cloud')}</span> <span class="mh-word" data-label="bar.products.cloudforest">${T('bar.products.cloudforest')}${star}</span></span>`;
const smallLogo = () => `<img class="mh-logo" src="${LOGO}" alt="" width="${SMALL_LOGO}" height="${SMALL_LOGO}">`;

const mastheadLarge = () => `<div class="mh mh-large"><h1 class="mh-in">${logoInline()}${words(drawing('masthead-star'))}</h1></div>`;
const mastheadSmall = () => `<div class="mh mh-small"><p class="mh-in">${smallLogo()}${words()}</p></div>`;
const mastheadHome = () => `<div class="mh mh-small"><a class="mh-in" href="index.html">${smallLogo()}${words()}</a></div>`;

export { mastheadLarge, mastheadSmall, mastheadHome };
