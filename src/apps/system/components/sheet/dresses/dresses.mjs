// A part drawn in a product's dress: a figure with its caption, a row of states each captioned under it, a product's
// name with its logo, a dress, and the dresses of a part of the base side by side (on a phone a row one swipes).
import { T } from '../../../build/locales.mjs';
import { LOGOS } from '../../../build/paths.mjs';

// the bar's cut of a product's logo, as the dress's name shows it
const LOGO_CUT = '-bar.svg';

const fig = (caption, body, cls = '') => `<figure class="st ${cls}"><figcaption>${caption}</figcaption>${body}</figure>`;
// a row of states that does not wrap, each with its caption under it: [[caption, html], …]
const states = (items) => `<ul class="states">${items.map(([caption, html]) => `<li>${html}<span class="cap-under">${caption}</span></li>`).join('')}</ul>`;
const logo = (p) => `<img src="${LOGOS}${p.logo}${LOGO_CUT}" alt="" height="24">${T(p.name)}`;
const dress = (p, body) => `<section class="dress " data-product="${p.id}" aria-label="${T(p.name)}"><h4 class="dress-name">${logo(p)}</h4>${body}</section>`;
// the dresses of a part: { swipe, label } name the words of the swipe's caption and of the region, cls the layout,
// tail what follows the last dress in the markup
function dresses(products, body, { swipe, label, cls = '', tail = '' }) {
  return `<p class="swipe-cap">${T(swipe)}</p><div class="dresses shared ${cls}" role="region" aria-label="${T(label)}" tabindex="0">${products.map((p) => dress(p, body(p))).join('\n')}${tail}</div>`;
}

export { fig, states, logo, dress, dresses };
