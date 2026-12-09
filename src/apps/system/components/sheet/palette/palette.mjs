// A product's palette by role and what changed in it, and its contrast: every pair it carries (content/pairs.json),
// measured from the family's tokens by WCAG's formula. A role that belongs to one part (content/roles.json) is shown
// and measured only for a product whose set measures that part.
import { escapeHtmlValue } from '../../../build/html.mjs';
import { renderWord } from '../../../build/locales.mjs';
import { preparePalette, prepareContrast } from '../../../build/contrast-specimens.mjs';
import { formatContrast } from '../../../../../../scripts/build/palette-contrast.mjs';

function renderPalette(product) {
  const roles = preparePalette(product);
  return `<details class="more"><summary>${renderWord('set.palette')}</summary><ul class="pal">${roles.map(({ role: r, colour: c }) => { return `<li><span class="sw" style="background:${c}"></span><span><b data-editorial="roles.json#[role=${r}].role">${r}</b><code data-palette="${product.id}/${r}">${c}</code></span></li>`; }).join('')}</ul>
  <p class="cap">${renderWord('set.reasons')}</p><ul class="reasons">${product.reasons.map((c, i) => `<li data-editorial="products.json#[id=${product.id}].reasons[${i}]">${escapeHtmlValue(c)}</li>`).join('')}</ul></details>`;
}

function renderContrast(product) {
  const { rows, passedCount: pass } = prepareContrast(product);
  const fails = renderWord('set.fails');
  const renderContrastRow = (r) => `<tr><td><span class="pair"><span class="chipx${r.isStamp ? ' chipx-stamp' : ''}" style="background:${r.backgroundColour};color:${r.foregroundColour}" aria-hidden="true">${r.shouldShowSample ? renderWord('set.sample') : ''}</span><span data-label-fill="${escapeHtmlValue(JSON.stringify({ fg: { editorial: `pairs.json#[${r.sourceIndex}].fg[${r.foregroundIndex}]` }, bg: { editorial: `pairs.json#[${r.sourceIndex}].bg` } }))}">${renderWord('set.on', { fg: r.foregroundRole, bg: r.bg })}<br><span class="soft" data-editorial="pairs.json#[${r.sourceIndex}].where">${escapeHtmlValue(r.where)}</span></span></span></td><td class="r">${formatContrast(r.contrastRatio)}${r.passesContrast ? '' : ` <b class="fail">${fails}</b>`}</td><td class="r">${r.needs}</td></tr>`;
  return `<details class="more"><summary>${renderWord('set.contrast', { n: rows.length, pass })}</summary><table class="matrix"><thead><tr><th scope="col">${renderWord('set.pair')}</th><th scope="col" class="r">${renderWord('set.ratio')}</th><th scope="col" class="r">${renderWord('set.needs')}</th></tr></thead><tbody>
  ${rows.map(renderContrastRow).join('\n')}</tbody></table></details>`;
}

export { renderPalette, renderContrast };
