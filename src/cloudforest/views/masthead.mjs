// One drawing of the logo in every masthead, so its star replays on a press wherever it stands; rules pages keep
// the small home link.
// The loading screen needs the mark before the table's controls are available.
import { logoParts } from '../../../scripts/build/logo.mjs';
import { T } from '../build/locales.mjs';
import { drawing } from '../build/drawings.mjs';
import { warn } from '../../../scripts/build/problems.mjs';

const LARGE_LOGO = 72;
const SMALL_LOGO = 40;
// where the family's logo holds its star: the part the large masthead turns
const STAR = '<path fill="#efbf55" d="M54 4';

let drawnLogoCount = 0;

function renderInlineLogo(size) {
  const parts = logoParts('cloud-forest', STAR);
  if (!parts) { warn('the logo cloud-forest.svg has no star where the build looks for it'); return ''; }
  // the catalogue, the opening and the table's heads stand on one page: every drawing keeps ids of its own, numbered
  // in the build's fixed order so two builds give the same bytes
  drawnLogoCount += 1;
  const prefix = `mh-${drawnLogoCount}-`;
  const [logo, star] = parts.map(part => part.replaceAll('"mh-', `"${prefix}`).replaceAll('#mh-', `#${prefix}`));
  return drawing('masthead-logo', { logo, star, size });
}

const renderMastheadWords = (star = '') => `<span class="mh-name"><span class="mh-cloud" data-label="masthead.cloud">${T('masthead.cloud')}</span> <span class="mh-word" data-label="bar.products.cloudforest">${T('bar.products.cloudforest')}${star}</span></span>`;
const renderSmallLogo = () => renderInlineLogo(SMALL_LOGO);

const renderLargeMasthead = () => `<div class="mh mh-large"><h1 class="mh-in">${renderInlineLogo(LARGE_LOGO)}${renderMastheadWords(drawing('masthead-star'))}</h1></div>`;
const renderSmallMasthead = () => `<div class="mh mh-small"><p class="mh-in">${renderSmallLogo()}${renderMastheadWords()}</p></div>`;
const renderHomeMasthead = () => `<div class="mh mh-small"><a class="mh-in" href="index.html">${renderSmallLogo()}${renderMastheadWords()}</a></div>`;

export { renderLargeMasthead, renderSmallMasthead, renderHomeMasthead, renderLargeMasthead as mastheadLarge, renderSmallMasthead as mastheadSmall };
