// The masthead: large on the home, where it is the page's h1, its logo drawn into the page from the family's file
// (scripts/build/logo.mjs), so that its aerostat alone can rise once as the page opens and again at a press; small on
// a question and on the end, one line, a link home, the logo's file.
import { logoParts } from '../../../scripts/build/logo.mjs';
import { T } from '../build/locales.mjs';
import { E } from '../../apps/cloudballoon/build/html.mjs';
import { fillMarkup, labelAttributes } from './marked-words.mjs';
import { LOGO, HOME } from '../build/paths.mjs';
import { drawing } from '../build/drawings.mjs';
import { warn } from '../../apps/cloudballoon/build/problems.mjs';

// where the family's logo holds its aerostat: the group the large masthead lifts
const AEROSTAT_GROUP = '<g transform="translate(44 3)';
const LOGO_SMALL = 40;

function logoInline() {
  const parts = logoParts('cloud-balloon', AEROSTAT_GROUP);
  if (!parts) { warn('the logo cloud-balloon.svg has no aerostat group where the build looks for it'); return ''; }
  return drawing('masthead-logo', { logo: parts[0], aerostat: parts[1] });
}

function name() {
  const fill = { cloud: { label: 'masthead.cloud' }, product: { label: 'bar.products.cloudballoon' } };
  const words = fillMarkup(T('site.masthead'), {
    cloud: '<span class="mh-cloud">' + T('masthead.cloud') + '</span>',
    product: '<span class="mh-word">' + T('bar.products.cloudballoon') + '</span>',
  });
  return '<span class="mh-name"' + labelAttributes('site.masthead', fill, E) + '>' + words + '</span>';
}
const mastheadLarge = () => `<header class="mh mh-large"><h1 class="mh-in" id="home-h" tabindex="-1">${logoInline()}${name()}</h1></header>`;
const mastheadSmall = () => `<div class="mh mh-small"><a class="mh-in" href="${HOME}"><img class="mh-logo" src="${LOGO}" alt="" width="${LOGO_SMALL}" height="${LOGO_SMALL}">${name()}</a></div>`;

export { mastheadLarge, mastheadSmall };
