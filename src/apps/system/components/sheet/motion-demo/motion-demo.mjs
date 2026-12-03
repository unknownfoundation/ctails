// A list of motions, each with its duration and curve (read from the family's scale), its rule, and two stages: the
// motion done right and the fault, each playable (features/play-motion.js). At rest a world's stage shows faint
// where its thing starts. The interface's motions stand in the base; a world's in its product's set.
import { T } from '../../../build/locales.mjs';
import { ms, count } from '../../../build/tokens.mjs';
import { SAMPLES, motion } from '../../../build/content.mjs';
import { yes, no } from '../marks/marks.mjs';
import { chip } from '../../base/chip/chip.mjs';

const FOREST = 'cloudforest';
const WORLD = 'world';
const GHOST = 'ghost';
const PILE_TURN = '--open-tilt';
// the layers a stage is built of, in the order content/motions.json names them
const LAYER = {
  mover: () => '<span class="mover"></span>',
  ghost: () => '<span class="mover ghost"></span>',
  plate: () => '<span class="plate-a"></span>',
  layer: () => '<span class="layer"></span>',
  bands: () => '<span class="bands"><i></i><i></i><i></i></span>',
  card: () => '<span class="mover"><i></i><i></i></span>',
  chip: () => chip(SAMPLES.chips[0], '', ' aria-pressed="true" tabindex="-1"'),
};

function item(id) {
  const m = motion(id);
  const stage = m.stage.map((l) => LAYER[l]()).join('');
  const ghost = m.tempo === WORLD && m.stage.includes(GHOST) ? `<p class="soft">${T('motion.ghost')}</p>` : '';
  const turn = count(PILE_TURN, FOREST);
  const tilt = m.id === 'pile' ? ` style="--pile-turn:${turn}deg"` : '';
  const spec = T('motion.spec', { ms: ms(m.duration), duration: `<code data-editorial="motions.json#[id=${m.id}].duration">${m.duration}</code>`, curve: `<code data-editorial="motions.json#[id=${m.id}].curve">${m.curve}</code>` });
  return `<li class="mo mv-${m.kind || m.id}" data-product="${m.product}"${tilt}><h4>${T(`motion.${m.id}.title`)}</h4><p class="spec">${spec}</p><p>${T(`motion.${m.id}.rule`, { turn: turn < 0 ? T('number.negative', { value: -turn }) : turn })}</p>
  <div class="stage-pair"><div><div class="stage yes" aria-hidden="true">${stage}</div><p class="stage-cap">${yes()}${T('motion.yes')}</p></div><div><div class="stage no" aria-hidden="true">${stage}</div><p class="stage-cap">${no()}${T('motion.no', { fault: T(`motion.${m.id}.fault`) })}</p></div></div>
  ${ghost}
  <button class="btn play" type="button" data-play><span>${T('common.play')}</span></button></li>`;
}

// the motions given, under the swipe's caption where there is more than one
function motionList(ids, tempo) {
  const swipe = ids.length > 1 ? `<p class="swipe-cap">${T('sheet.swipe.motion')}</p>` : '';
  return `${swipe}<ul class="motion-list tempo-${tempo}" role="region" aria-label="${T('motion.label')}" tabindex="0">${ids.map(item).join('\n')}</ul>`;
}

export { motionList };
