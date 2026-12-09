// Who has what: the table of the parts and the products that have each (content/parts.json), a part drawn only in the
// dress of a product that has it; a cell is yes, no, or the product's own words for how it has the part.
import { escapeHtmlValue } from '../../../build/html.mjs';
import { renderWord } from '../../../build/locales.mjs';
import { PARTS, PRODUCTS } from '../../../build/content.mjs';
import { renderSection } from '../sections/sections.mjs';

function renderPartAvailability(availability) {
  if (availability === false) return `<span class="hasnt" aria-hidden="true">${renderWord('who.noMark')}</span><span class="vh">${renderWord('who.no')}</span>`;
  if (availability === true) return `<span class="has" aria-hidden="true"></span><span class="vh">${renderWord('who.yes')}</span>`;
  return `<span class="has" aria-hidden="true"></span> ${escapeHtmlValue(availability)}`;
}

function renderWhoHasWhat(note) {
  const head = `<tr><th scope="col">${renderWord('who.part')}</th>${PRODUCTS.map((product) => `<th scope="col"><a href="#${product.id}">${renderWord(product.short)}</a></th>`).join('')}</tr>`;
  const rows = PARTS.map((part) => `<tr><th scope="row" data-editorial="parts.json#[id=${part.id}].part">${escapeHtmlValue(part.part)}</th>${PRODUCTS.map((product) => `<td data-p="${renderWord(product.short)}"${typeof part.has[product.id] === 'string' ? ` data-editorial="parts.json#[id=${part.id}].has.${product.id}"` : ''}>${renderPartAvailability(part.has[product.id])}</td>`).join('')}</tr>`);
  const lead = `<p>${renderWord('who.lead', { note })}</p>`;
  return renderSection('who', renderWord('who.heading'), lead, `<table class="has-table"><caption>${renderWord('who.caption')}</caption><thead>${head}</thead><tbody>
${rows.join('\n')}</tbody></table>
<p class="sh-note">${renderWord('who.note')}</p>`);
}

export { renderWhoHasWhat };
