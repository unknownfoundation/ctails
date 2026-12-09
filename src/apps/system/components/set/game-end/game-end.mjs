// Cloud Forest's end of a game: four seats at rest on their stumps (the animals whole from the family, in the sprite),
// the timing of the ceremony.
import { renderWord } from '../../../build/locales.mjs';
import { prepareCeremonySpecimen } from '../../../build/ceremony-specimen.mjs';
import { renderDrawing } from '../../../build/drawings.mjs';
import { renderFigure } from '../../sheet/dresses/dresses.mjs';

export const GAME_END_LINK_WORD = 'end.link';

function renderGameEnd() {
  const { timing, rules, seats: podium, reviewHref } = prepareCeremonySpecimen();
  const drawSeat = {
    first: () => renderDrawing('podium-first', { label: renderWord('end.seat.first') }),
    second: () => renderDrawing('podium-second', { label: renderWord('end.seat.second') }),
    third: () => renderDrawing('podium-third', { label: renderWord('end.seat.third') }),
    fourth: () => renderDrawing('podium-fourth', { label: renderWord('end.seat.fourth') }),
  };
  const seats = podium.map(seat => drawSeat[seat]()).join('\n');
  const ceremony = rules.map(key => `<li>${renderWord('end.ceremony.' + key, timing)}</li>`).join('');
  return `
    <figure class="st full"><figcaption>${renderWord('end.rest')}</figcaption><div class="fe-podium">
${seats}
</div></figure>
    ${renderFigure(renderWord('end.ceremony.caption'), `<ul class="fe-rules">${ceremony}</ul>`)}
    ${reviewHref ? `<a class="a-card" href="${reviewHref}" target="_blank" rel="noopener">${renderWord(GAME_END_LINK_WORD)}</a>` : ''}`;
}

export { renderGameEnd };
