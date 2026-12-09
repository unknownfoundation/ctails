// Cloud Forest's seat's marks: the place cut into the portrait, the seat that acts, the seal of a card with an effect,
// (their own styles, seat-marks.css beside this file).
import { escapeHtmlValue, formatSignedFigure } from '../../../build/html.mjs';
import { renderWord } from '../../../build/locales.mjs';
import { PORTRAIT_SIZE, renderPortrait } from '../player/portrait.mjs';
import { sampleRef, SAMPLES } from '../../../build/content.mjs';
import { readTokenPixels } from '../../../build/tokens.mjs';
import { renderFigure } from '../../sheet/dresses/dresses.mjs';

const FOREST = 'cloudforest';
const ON_PLATE = 48;


function renderSeatMarks() {
  const [firstSeat, secondSeat] = SAMPLES.players.seats, cardMarks = SAMPLES.cardMarks;
  const renderSeatPlace = (seat) => `<span class="fm-port">${renderPortrait(seat.animal, PORTRAIT_SIZE)}<span class="fm-pl${Number(seat.place) === 1 ? ' is-first' : ''}" aria-hidden="true">${escapeHtmlValue(seat.place)}</span><span class="vh">${escapeHtmlValue(seat.place)}${renderWord(seat.placeWord)}</span></span>`;
  const renderSeatPlate = (seat, className, tab) => `<p class="fm-plate ${className}"><span class="fm-tab">${tab}</span>${renderPortrait(seat.animal, ON_PLATE)}<span class="player-name" data-editorial="${sampleRef(seat, 'name')}">${escapeHtmlValue(seat.name)}</span></p>`;
  return `
    ${renderFigure(renderWord('marks.place'), `<p class="fm-row">${[firstSeat, secondSeat].map(renderSeatPlace).join('')}</p>`)}
    ${renderFigure(renderWord('marks.acts'), `<div class="fm-plates">${renderSeatPlate(firstSeat, 'is-move', renderWord('marks.throws'))}${renderSeatPlate(secondSeat, 'is-answer', renderWord('marks.answers'))}</div>`)}
    ${renderFigure(renderWord('marks.seal', { size: readTokenPixels('--seal', FOREST) }), `<p class="fm-card"><span class="fm-idx" data-editorial="${sampleRef(cardMarks, 'rank')}">${escapeHtmlValue(cardMarks.rank)}</span><span class="fm-seal" data-editorial="${sampleRef(cardMarks, 'seal')}">${formatSignedFigure(cardMarks.seal)}</span></p>`)}
`;
}

export { renderSeatMarks };
