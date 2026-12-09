// A list of motions, each with its duration and curve (read from the family's scale), its rule, and two stages: the
// motion done right and the fault, each playable (features/play-motion.js). At rest a world's stage shows faint
// where its thing starts. The interface's motions stand in the base; a world's in its product's set.
import { renderWord } from '../../../build/locales.mjs';
import { SAMPLES } from '../../../build/content.mjs';
import { prepareMotionSpecimen } from '../../../build/motion-specimens.mjs';
import { renderYesMark, renderNoMark } from '../marks/marks.mjs';
import { renderChip } from '../../base/chip/chip.mjs';

// the layers a stage is built of, in the order content/motions.json names them
const LAYER = {
  mover: () => '<span class="mover"></span>',
  ghost: () => '<span class="mover ghost"></span>',
  plate: () => '<span class="plate-a"></span>',
  layer: () => '<span class="layer"></span>',
  bands: () => '<span class="bands"><i></i><i></i><i></i></span>',
  card: () => '<span class="mover"><i></i><i></i></span>',
  chip: () => renderChip(SAMPLES.chips[0], '', ' aria-pressed="true" tabindex="-1"'),
};

function renderMotionSpecimen(id) {
  const { motion, hasGhost, turn, durationMs, turnReading } = prepareMotionSpecimen(id);
  const stage = motion.stage.map(layer => LAYER[layer]()).join('');
  const ghost = hasGhost ? `<p class="soft">${renderWord('motion.ghost')}</p>` : '';
  const tilt = motion.id === 'pile' ? ` style="--pile-turn:${turn}deg"` : '';
  const specimenReading = renderWord('motion.spec', { ms: durationMs, duration: `<code data-editorial="motions.json#[id=${motion.id}].duration">${motion.duration}</code>`, curve: `<code data-editorial="motions.json#[id=${motion.id}].curve">${motion.curve}</code>` });
  return `<li class="mo mv-${motion.kind || motion.id}" data-product="${motion.product}"${tilt}><h4>${renderWord(`motion.${motion.id}.title`)}</h4><p class="spec">${specimenReading}</p><p>${renderWord(`motion.${motion.id}.rule`, { turn: turnReading })}</p>
  <div class="stage-pair"><div><div class="stage yes" aria-hidden="true">${stage}</div><p class="stage-cap">${renderYesMark()}${renderWord('motion.yes')}</p></div><div><div class="stage no" aria-hidden="true">${stage}</div><p class="stage-cap">${renderNoMark()}${renderWord('motion.no', { fault: renderWord(`motion.${motion.id}.fault`) })}</p></div></div>
  ${ghost}
  <button class="btn play" type="button" data-play><span>${renderWord('common.play')}</span></button></li>`;
}

// the motions given, under the swipe's caption where there is more than one
function renderMotionList(ids, tempo) {
  const swipe = ids.length > 1 ? `<p class="swipe-cap">${renderWord('sheet.swipe.motion')}</p>` : '';
  return `${swipe}<ul class="motion-list tempo-${tempo}" role="region" aria-label="${renderWord('motion.label')}" tabindex="0">${ids.map(renderMotionSpecimen).join('\n')}</ul>`;
}

export { renderMotionList };
