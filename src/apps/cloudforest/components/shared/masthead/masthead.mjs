// One drawing of the logo in every masthead, so its star replays on a press wherever it stands; rules pages keep
// the small home link.
// The loading screen needs the mark before the table's controls are available.
import { logoParts } from '../../../../../../scripts/build/logo.mjs';
import { T } from '../../../build/locales.mjs';
import { drawing } from '../../../build/drawings.mjs';
import { warn } from '../../../build/problems.mjs';

// the sizes, in px, of the large and the small masthead's logo before the family's styles size them
const LARGE_LOGO = 72;
const SMALL_LOGO = 40;
// where the family's logo holds its star: the part the large masthead turns
const STAR = '<path fill="#efbf55" d="M54 4';

// the count of logos drawn so far in this build
let drawnLogos = 0;

function logoInline(size) {
  const parts = logoParts('cloud-forest', STAR);
  if (!parts) { warn('the logo cloud-forest.svg has no star where the build looks for it'); return ''; }
  // the catalogue, the opening and the table's heads stand on one page: every drawing keeps ids of its own, numbered
  // in the build's fixed order so two builds give the same bytes
  drawnLogos += 1;
  const prefix = `mh-${drawnLogos}-`;
  const [logo, star] = parts.map(part => part.replaceAll('"mh-', `"${prefix}`).replaceAll('#mh-', `#${prefix}`));
  return drawing('masthead-logo', { logo, star, size });
}

const words = (star = '') => `<span class="mh-name"><span class="mh-cloud" data-label="masthead.cloud">${T('masthead.cloud')}</span> <span class="mh-word" data-label="bar.products.cloudforest">${T('bar.products.cloudforest')}${star}</span></span>`;
const smallLogo = () => logoInline(SMALL_LOGO);

const mastheadLarge = () => `<div class="mh mh-large"><h1 class="mh-in">${logoInline(LARGE_LOGO)}${words(drawing('masthead-star'))}</h1></div>`;
const mastheadSmall = () => `<div class="mh mh-small"><p class="mh-in">${smallLogo()}${words()}</p></div>`;
const mastheadHome = () => `<div class="mh mh-small"><a class="mh-in" href="index.html">${smallLogo()}${words()}</a></div>`;

export { mastheadLarge, mastheadSmall, mastheadHome };
