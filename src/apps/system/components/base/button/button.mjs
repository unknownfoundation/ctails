// Open the real product controls in proofing frames to keep each product’s cascade intact.
import { renderWord } from '../../../build/locales.mjs';
import { escapeHtmlValue } from '../../../build/html.mjs';
import { FAMILY } from '../../../build/paths.mjs';
import { buttonStylesheet } from '../../../build/button-styles.mjs';
import { BUTTON_FAMILIES } from './button-families.mjs';
import { buttonSpecimensByProduct } from '../../../build/button-specimens.mjs';
import { PRODUCTS } from '../../../build/content.mjs';
import { renderSubsection } from '../../sheet/sections/sections.mjs';

// The generated family reference also illustrates the base button primitive.
const button = (cls, words, disabled) => `<button class="btn ${cls}" type="button"${disabled ? ' disabled' : ''}><span>${words}</span></button>`;

const galleries = new Map();

function prepareButtonGallery(p) {
  const family = BUTTON_FAMILIES[p.id];
  const { controls, style = '', sprite = '', rootAttributes = '' } = buttonSpecimensByProduct[p.id].examples();
  const captions = Object.entries(family);
  if (captions.length !== Object.keys(controls).length || captions.some(([id]) => !Object.hasOwn(controls, id))) {
    throw new Error('Unmatched button names for ' + p.id);
  }
  return { style, sprite, rootAttributes, examples: captions.map(([id, kind]) => ({ kind, ...controls[id] })) };
}

function frame(p) {
  if (galleries.has(p.id)) return galleries.get(p.id);
  const { style, sprite, rootAttributes, examples } = prepareButtonGallery(p);
  const groups = examples.map(({ kind, states, draw }) => {
    return `<section class="specimen-kind"><h2>${renderWord(kind)}</h2><ul class="specimen-states">${states.map(state =>
      `<li data-state="${state}">${draw(state)}<small>${renderWord('state.' + state)}</small></li>`).join('')}</ul></section>`;
  }).join('');
  const title = renderWord('button.specimens', { product: renderWord(p.name) });
  const html = `<!doctype html><html lang="en" data-product="${p.id}" class="js"${rootAttributes}><meta charset="utf-8">
<title>${title}</title><link rel="stylesheet" href="${FAMILY}fonts/fonts.css">
<link rel="stylesheet" href="${buttonStylesheet(p.id)}"><link rel="stylesheet" href="components/base/button/specimen-frame.css">
<style>${style}</style><body>${sprite}<main class="specimen-gallery">${groups}</main></body></html>`;
  const markup = `<iframe title="${title}" loading="lazy" sandbox="allow-same-origin allow-popups allow-popups-to-escape-sandbox" srcdoc="${escapeHtmlValue(html)}"></iframe>`;
  galleries.set(p.id, markup);
  return markup;
}

function buttonFamily(p, { productName = true } = {}) {
  const title = productName ? renderWord(p.name) : renderWord('button.heading');
  const kinds = Object.values(BUTTON_FAMILIES[p.id]).map(kind => `<span data-button-kind>${renderWord(kind)}</span>`).join('');
  return `<details class="button-family" data-product="${p.id}" data-button-family="${p.id}">
<summary><span class="button-family-title">${title}</span><span class="button-family-kinds">${kinds}</span></summary>
${frame(p)}</details>`;
}

const buttonPart = () => renderSubsection('b-button', renderWord('button.heading'), renderWord('button.lead'),
  `<div class="button-families">${PRODUCTS.map(product => buttonFamily(product)).join('')}</div>`);

export { button, buttonFamily, buttonPart };
