// The masthead, large at the page's head and its h1: the logo, drawn into the page from the family's file
// (scripts/build/logo.mjs) so that its sun can move, and the name, "Cloud" light and the site's word heavy.
import { logoBody } from '../../../scripts/build/logo.mjs';
import { drawing } from '../build/drawings.mjs';
import { word } from '../build/locales.mjs';
import { warn } from '../../apps/cloudsunset/build/problems.mjs';

// the logo's geometry, in its own 64 units: the top of the sun's cut as the family's file draws it, and how much higher
// the window it becomes reaches, so the sun can start up there and sink behind a cut that stands still
const CUT_X = 34, CUT_Y = 30, CUT_W = 22, CUT_H = 14.2;
const CUT_REACH = 14;
// a length of the drawing is written to this many significant digits
const LENGTH_DIGITS = 6;
const SUN = /<circle([^>]*?)\sclip-path="(url\(#mh-[\w-]+\))"\s*\/>/;

const length = (n) => String(Number(n.toPrecision(LENGTH_DIGITS)));
const rect = (x, y, w, h) => `<rect x="${length(x)}" y="${length(y)}" width="${length(w)}" height="${length(h)}"/>`;

// The sun's cut becomes a window that stands still while the sun moves behind it. At rest the picture is the file's.
function mastheadLogo() {
  let body = logoBody('cloud-sunset');
  const sun = SUN.exec(body);
  const top = rect(CUT_X, CUT_Y, CUT_W, CUT_H);
  if (!sun || !body.includes(top)) {
    warn("the family's cloud-sunset.svg: the sun or the top of its cut is not where the build looks for it");
    return '';
  }
  body = body.split(top).join(rect(CUT_X, CUT_Y - CUT_REACH, CUT_W, CUT_H + CUT_REACH));
  body = body.split(sun[0]).join(`<g clip-path="${sun[2]}"><circle class="mh-sun"${sun[1]}/></g>`);
  return drawing('masthead-logo', { logo: body });
}

function renderMasthead() {
  // the space after "Cloud" stays inside its span, so the two words keep their gap however the spans are styled
  const name = `<span class="mh-name"><span data-label="masthead.cloud" class="mh-cloud">${word('masthead.cloud')} </span>`
    + `<span data-label="bar.products.cloudsunset" class="mh-word">${word('bar.products.cloudsunset')}</span></span>`;
  return `<div class="mh mh-large"><h1 class="mh-in">${mastheadLogo()}${name}</h1></div>`;
}

export { renderMasthead };
