// A product's palette by role and what changed in it, and its contrast: every pair it carries (content/pairs.json),
// measured from the family's tokens by WCAG's formula. A role that belongs to one part (content/roles.json) is shown
// and measured only for a product whose set measures that part.
import { E } from '../../../build/html.mjs';
import { T } from '../../../build/locales.mjs';
import { ROLES, PAIRS } from '../../../build/content.mjs';
import { colour, ratio, passes, formatContrast } from '../../../build/palettes.mjs';

const TEXT_NEED = 4.5;
const STAMP_PAIR = 'stamp-ink';

const partOf = new Map(ROLES.map((r) => [r.role, r.part]));
const measures = (p, role) => { const part = partOf.get(role); return !part || p.measured.includes(part); };

function palette(p) {
  const roles = ROLES.filter((r) => r.inPalette && measures(p, r.role)).map((r) => r.role);
  return `<details class="more"><summary>${T('set.palette')}</summary><ul class="pal">${roles.map((r) => { const c = colour(p.id, r); return `<li><span class="sw" style="background:${c}"></span><span><b data-editorial="roles.json#[role=${r}].role">${r}</b><code data-palette="${p.id}/${r}">${c}</code></span></li>`; }).join('')}</ul>
  <p class="cap">${T('set.reasons')}</p><ul class="reasons">${p.reasons.map((c, i) => `<li data-editorial="products.json#[id=${p.id}].reasons[${i}]">${E(c)}</li>`).join('')}</ul></details>`;
}

// each pair the product carries, measured at its palette's colours: of two foregrounds the one that stands out more
function measured(p) {
  const at = (role) => colour(p.id, role);
  return PAIRS.filter((x) => [...x.fg, x.bg].every((r) => measures(p, r))).map((x) => {
    const bgc = at(x.bg);
    const best = x.fg.map((f) => { const c = at(f); return { f, c, r: ratio(c, bgc) }; }).sort((a, b) => b.r - a.r)[0];
    return { ...x, sourceIndex: PAIRS.indexOf(x), fg: best.f, fgIndex: x.fg.indexOf(best.f), fgc: best.c, bgc, r: best.r, pass: passes(best.r, x.needs) };
  });
}

function contrast(p) {
  const rows = measured(p);
  const pass = rows.filter((r) => r.pass).length;
  const fails = T('set.fails');
  const tr = (r) => `<tr><td><span class="pair"><span class="chipx${r.fg === STAMP_PAIR ? ' chipx-stamp' : ''}" style="background:${r.bgc};color:${r.fgc}" aria-hidden="true">${r.needs >= TEXT_NEED || r.fg === STAMP_PAIR ? T('set.sample') : ''}</span><span data-label-fill="${E(JSON.stringify({ fg: { editorial: `pairs.json#[${r.sourceIndex}].fg[${r.fgIndex}]` }, bg: { editorial: `pairs.json#[${r.sourceIndex}].bg` } }))}">${T('set.on', { fg: r.fg, bg: r.bg })}<br><span class="soft" data-editorial="pairs.json#[${r.sourceIndex}].where">${E(r.where)}</span></span></span></td><td class="r">${formatContrast(r.r)}${r.pass ? '' : ` <b class="fail">${fails}</b>`}</td><td class="r">${r.needs}</td></tr>`;
  return `<details class="more"><summary>${T('set.contrast', { n: rows.length, pass })}</summary><table class="matrix"><thead><tr><th scope="col">${T('set.pair')}</th><th scope="col" class="r">${T('set.ratio')}</th><th scope="col" class="r">${T('set.needs')}</th></tr></thead><tbody>
  ${rows.map(tr).join('\n')}</tbody></table></details>`;
}

export { palette, contrast };
