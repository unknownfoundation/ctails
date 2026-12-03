// Cloud Forest's seat's marks: the place cut into the portrait, the seat that acts, the seal of a card with an effect,
// (their own styles, seat-marks.css beside this file).
import { E, signed } from '../../../build/html.mjs';
import { T } from '../../../build/locales.mjs';
import { ANIMALS } from '../../../build/paths.mjs';
import { sampleRef, SAMPLES } from '../../../build/content.mjs';
import { px } from '../../../build/tokens.mjs';
import { fig } from '../../sheet/dresses/dresses.mjs';

const FOREST = 'cloudforest';
const PORTRAIT = 64;           // the portrait's sizes in the page's markup: on the place's row, on a plate
const ON_PLATE = 48;

const portrait = (animal, size) => `<img src="${ANIMALS}${animal}.svg" alt="" width="${size}" height="${size}">`;

function marks() {
  const [a, b] = SAMPLES.players.seats, c = SAMPLES.cardMarks;
  const place = (s) => `<span class="fm-port">${portrait(s.animal, PORTRAIT)}<span class="fm-pl${Number(s.place) === 1 ? ' is-first' : ''}" aria-hidden="true">${E(s.place)}</span><span class="vh">${E(s.place)}${T(s.placeWord)}</span></span>`;
  const plate = (s, cls, tab) => `<p class="fm-plate ${cls}"><span class="fm-tab">${tab}</span>${portrait(s.animal, ON_PLATE)}<span class="player-name" data-editorial="${sampleRef(s, 'name')}">${E(s.name)}</span></p>`;
  return `
    ${fig(T('marks.place'), `<p class="fm-row">${[a, b].map(place).join('')}</p>`)}
    ${fig(T('marks.acts'), `<div class="fm-plates">${plate(a, 'is-move', T('marks.throws'))}${plate(b, 'is-answer', T('marks.answers'))}</div>`)}
    ${fig(T('marks.seal', { size: px('--seal', FOREST) }), `<p class="fm-card"><span class="fm-idx" data-editorial="${sampleRef(c, 'rank')}">${E(c.rank)}</span><span class="fm-seal" data-editorial="${sampleRef(c, 'seal')}">${signed(c.seal)}</span></p>`)}
`;
}

export { marks };
