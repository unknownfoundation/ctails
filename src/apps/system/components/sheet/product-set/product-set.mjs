// One product's set, in its own dress: its name, what it is for, its object colours (from the family's palette) and
// its parts; then each part of its set (content/products.json, in its order), its palette and its contrast.
import { E } from '../../../build/html.mjs';
import { T, pick } from '../../../build/locales.mjs';
import { colour } from '../../../build/palettes.mjs';
import { ms, seconds } from '../../../build/tokens.mjs';
import { balloonRules, forestSettings } from '../../../build/config.mjs';
import { logo } from '../dresses/dresses.mjs';
import { setPart } from '../sections/sections.mjs';
import { palette, contrast } from '../palette/palette.mjs';
import { motionList } from '../motion-demo/motion-demo.mjs';
import { shapes } from '../../set/shapes/shapes.mjs';
import { rows } from '../../set/row/row.mjs';
import { search } from '../../set/search/search.mjs';
import { choices } from '../../set/choice/choice.mjs';
import { verdicts, counter } from '../../set/verdict/verdict.mjs';
import { cardLinks } from '../../set/card-link/card-link.mjs';
import { player } from '../../set/player/player.mjs';
import { timers } from '../../set/timer/timer.mjs';
import { marks } from '../../set/seat-marks/seat-marks.mjs';
import { gameEnd } from '../../set/game-end/game-end.mjs';
import { buttonFamily } from '../../base/button/button.mjs';
import { jumps } from '../../set/jumps/jumps.mjs';

const WORLD = 'world';
const OBJECTS = ['obj-1', 'obj-2', 'obj-3'];
const PULSE = '--pulse';
const PLUS = '--d-2';
// the figures and names a part's lead quotes: the plus turning, the attribute a row's button carries, the animals'
// file, the answer's time and its signals, the pulse of the last seconds
const forestTimer = forestSettings.timer;
const SECONDS_PER_MINUTE = 60;
const timeWord = seconds => T('@cloudballoon:setup.minutes', { n: seconds / SECONDS_PER_MINUTE });
const [shortTime, mediumTime, longTime] = balloonRules.time.choices.map(timeWord);
const [firstSignal, middleSignal, lastSignal] = balloonRules.signals.map(signal => signal.at).reverse();
const LEAD_FIGURES = { plus: ms(PLUS), expanded: `<code>${T('technical.expanded')}</code>`,
  shortTime, mediumTime, longTime, startTime: timeWord(balloonRules.time.chosen), firstSignal, middleSignal, lastSignal,
  time: forestTimer.chosen, warning: forestTimer.signals[0], final: forestTimer.lastTicks[0], pulse: seconds(PULSE) };
// each part of a set: its body, and the classes its box adds for the styles copied from its product
const PARTS = {
  shapes: { body: () => shapes() },
  row: { body: (p, o) => rows(o) },
  search: { body: search },
  counter: { body: () => counter() },
  choice: { body: choices },
  verdict: { body: verdicts },
  cardlink: { body: cardLinks },
  player: { body: player },
  timer: { body: timers },
  marks: { body: () => marks(), cls: () => ' fr-marks' },
  end: { body: () => gameEnd(), cls: () => ' fr-end' },
  tabs: { body: jumps },
  world: { body: (p, o) => motionList(o.motions, WORLD) },
};

function part(p, o) {
  const id = `${p.id}-p-${o.part}`;
  const def = PARTS[o.part];
  return setPart(id, pick(`${o.part}.heading`, p.id), pick(`${o.part}.lead`, p.id, LEAD_FIGURES), def.body(p, o), def.cls ? def.cls(o) : '');
}

function productSet(p) {
  const objs = OBJECTS.map((r, i) => { const c = colour(p.id, r); return `<li data-editorial="products.json#[id=${p.id}].objects[${i}]"><span class="sw" style="background:${c}"></span>${E(p.objects[i])} <code data-palette="${p.id}/${r}">${c}</code></li>`; }).join('');
  return `<section class="sh-part product" id="${p.id}" data-product="${p.id}" aria-labelledby="${p.id}-h"><header class="product-head"><h2 class="dress-name" id="${p.id}-h">${logo(p)}</h2>
    <p data-editorial="products.json#[id=${p.id}].purpose">${E(p.purpose)}</p><ul class="objs" aria-label="${T('set.objects')}">${objs}</ul><p class="soft" data-editorial="products.json#[id=${p.id}].parts">${T('set.parts', { parts: E(p.parts) })}</p></header>
    ${p.set.map((o) => part(p, o)).join('\n')}
    ${buttonFamily(p, { productName: false })}
    ${palette(p)}
    ${contrast(p)}</section>`;
}

export { productSet };
