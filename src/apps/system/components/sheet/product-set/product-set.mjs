// One product's set, in its own dress: its name, what it is for, its object colours (from the family's palette) and
// its parts; then each part of its set (content/products.json, in its order), its palette and its contrast.
import { escapeHtmlValue } from '../../../build/html.mjs';
import { renderWord, pickProductWordText } from '../../../build/locales.mjs';
import { resolveRoleColour } from '../../../build/palettes.mjs';
import { LEAD_FIGURES } from '../../../build/product-rule-figures.mjs';
import { renderProductLogo } from '../dresses/dresses.mjs';
import { renderSetPart } from '../sections/sections.mjs';
import { renderPalette, renderContrast } from '../palette/palette.mjs';
import { renderMotionList } from '../motion-demo/motion-demo.mjs';
import { renderShapes } from '../../set/shapes/shapes.mjs';
import { renderRows } from '../../set/row/row.mjs';
import { renderSearch } from '../../set/search/search.mjs';
import { renderChoices } from '../../set/choice/choice.mjs';
import { renderVerdicts } from '../../set/verdict/verdict.mjs';
import { renderQuestionProgress } from '../../set/question-progress.mjs';
import { renderCardLinks } from '../../set/card-link/card-link.mjs';
import { player } from '../../set/player/player.mjs';
import { renderTimers } from '../../set/timer/timer.mjs';
import { renderSeatMarks } from '../../set/seat-marks/seat-marks.mjs';
import { renderGameEnd } from '../../set/game-end/game-end.mjs';
import { buttonFamily } from '../../base/button/button.mjs';
import { renderJumps } from '../../set/jumps/jumps.mjs';

const WORLD = 'world';
const OBJECTS = ['obj-1', 'obj-2', 'obj-3'];
// each part of a set: its body, and the classes its box adds for the styles copied from its product
const partRenderers = {
  shapes: { body: () => renderShapes() },
  row: { body: (product, partSettings) => renderRows(partSettings) },
  search: { body: renderSearch },
  counter: { body: renderQuestionProgress },
  choice: { body: renderChoices },
  verdict: { body: renderVerdicts },
  cardlink: { body: renderCardLinks },
  player: { body: player },
  timer: { body: renderTimers },
  marks: { body: () => renderSeatMarks(), getClassName: () => ' fr-marks' },
  end: { body: () => renderGameEnd(), getClassName: () => ' fr-end' },
  tabs: { body: renderJumps },
  world: { body: (product, partSettings) => renderMotionList(partSettings.motions, WORLD) },
};

function renderProductPart(product, partSettings) {
  const id = `${product.id}-p-${partSettings.part}`;
  const partDefinition = partRenderers[partSettings.part];
  return renderSetPart(id, pickProductWordText(`${partSettings.part}.heading`, product.id), pickProductWordText(`${partSettings.part}.lead`, product.id, LEAD_FIGURES), partDefinition.body(product, partSettings), partDefinition.getClassName ? partDefinition.getClassName(partSettings) : '');
}

function renderProductSet(product) {
  const objectSwatches = OBJECTS.map((role, roleIndex) => { const roleColour = resolveRoleColour(product.id, role); return `<li data-editorial="products.json#[id=${product.id}].objects[${roleIndex}]"><span class="sw" style="background:${roleColour}"></span>${escapeHtmlValue(product.objects[roleIndex])} <code data-palette="${product.id}/${role}">${roleColour}</code></li>`; }).join('');
  return `<section class="sh-part product" id="${product.id}" data-product="${product.id}" aria-labelledby="${product.id}-h"><header class="product-head"><h2 class="dress-name" id="${product.id}-h">${renderProductLogo(product)}</h2>
    <p data-editorial="products.json#[id=${product.id}].purpose">${escapeHtmlValue(product.purpose)}</p><ul class="objs" aria-label="${renderWord('set.objects')}">${objectSwatches}</ul><p class="soft" data-editorial="products.json#[id=${product.id}].parts">${renderWord('set.parts', { parts: escapeHtmlValue(product.parts) })}</p></header>
    ${product.set.map((partSettings) => renderProductPart(product, partSettings)).join('\n')}
    ${buttonFamily(product, { productName: false })}
    ${renderPalette(product)}
    ${renderContrast(product)}</section>`;
}

export { renderProductSet };
