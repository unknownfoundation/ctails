// Who has what: the table of the parts and the products that have each (content/parts.json), a part drawn only in the
// dress of a product that has it; a cell is yes, no, or the product's own words for how it has the part.
import { E } from '../../../build/html.mjs';
import { T } from '../../../build/locales.mjs';
import { PARTS, PRODUCTS } from '../../../build/content.mjs';
import { section } from '../sections/sections.mjs';

// the family's note of the system, which the table's lead names
const NOTE = `<code>${T('technical.note')}</code>`;

function cell(has) {
  if (has === false) return `<span class="hasnt" aria-hidden="true">${T('who.noMark')}</span><span class="vh">${T('who.no')}</span>`;
  if (has === true) return `<span class="has" aria-hidden="true"></span><span class="vh">${T('who.yes')}</span>`;
  return `<span class="has" aria-hidden="true"></span> ${E(has)}`;
}

function whoHasWhat() {
  const head = `<tr><th scope="col">${T('who.part')}</th>${PRODUCTS.map((p) => `<th scope="col"><a href="#${p.id}">${T(p.short)}</a></th>`).join('')}</tr>`;
  const rows = PARTS.map((r) => `<tr><th scope="row" data-editorial="parts.json#[id=${r.id}].part">${E(r.part)}</th>${PRODUCTS.map((p) => `<td data-p="${T(p.short)}"${typeof r.has[p.id] === 'string' ? ` data-editorial="parts.json#[id=${r.id}].has.${p.id}"` : ''}>${cell(r.has[p.id])}</td>`).join('')}</tr>`);
  const lead = `<p>${T('who.lead', { note: NOTE })}</p>`;
  return section('who', T('who.heading'), lead, `<table class="has-table"><caption>${T('who.caption')}</caption><thead>${head}</thead><tbody>
${rows.join('\n')}</tbody></table>
<p class="sh-note">${T('who.note')}</p>`);
}

export { whoHasWhat };
