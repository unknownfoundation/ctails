// A part drawn in a product's dress: a figure with its caption, a row of states each captioned under it, a product's
// name with its logo, a dress, and the dresses of a part of the base side by side (on a phone a row one swipes).
import { renderWord } from '../../../build/locales.mjs';
import { LOGOS } from '../../../build/paths.mjs';

// the bar's cut of a product's logo, as the dress's name shows it
const LOGO_CUT = '.svg';

const renderFigure = (caption, body, className = '') => `<figure class="st ${className}"><figcaption>${caption}</figcaption>${body}</figure>`;
// a row of states that does not wrap, each with its caption under it: [[caption, html], …]
const renderStates = (captionedStates) => `<ul class="states">${captionedStates.map(([caption, html]) => `<li>${html}<span class="cap-under">${caption}</span></li>`).join('')}</ul>`;
const renderProductLogo = (product) => `<img src="${LOGOS}${product.logo}${LOGO_CUT}" alt="" height="24">${renderWord(product.name)}`;
const renderDress = (product, body) => `<section class="dress " data-product="${product.id}" aria-label="${renderWord(product.name)}"><h4 class="dress-name">${renderProductLogo(product)}</h4>${body}</section>`;
// the dresses of a part: { swipe, label } name the words of the swipe's caption and of the region, cls the layout,
// tail what follows the last dress in the markup
function renderDresses(products, body, { swipe, label, cls: className = '', tail = '' }) {
  return `<p class="swipe-cap">${renderWord(swipe)}</p><div class="dresses shared ${className}" role="region" aria-label="${renderWord(label)}" tabindex="0">${products.map((product) => renderDress(product, body(product))).join('\n')}${tail}</div>`;
}

export { renderFigure, renderStates, renderProductLogo, renderDress, renderDresses };
