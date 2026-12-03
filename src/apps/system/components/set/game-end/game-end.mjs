// Cloud Forest's end of a game: four seats at rest on their stumps (the animals whole from the family, in the sprite),
// the timing of the ceremony.
import { REVIEW_ADDRESSES } from '../../../../../../scripts/build/review-addresses.mjs';
import { T } from '../../../build/locales.mjs';
import { seconds } from '../../../build/tokens.mjs';
import { forestSettings } from '../../../build/config.mjs';
import { drawing } from '../../../build/drawings.mjs';
import { fig } from '../../sheet/dresses/dresses.mjs';

// the ceremony's rules, in the order the sheet lists them
const FOREST = 'cloudforest';
const MS_PER_SECOND = 1000;
const CEREMONY = ['order', 'length', 'actions', 'still'];
export const GAME_END_LINK_WORD = 'end.link';
const GAME_END = '../cloudforest/index.html?screen=end&amp;ceremony=1';

function gameEnd() {
  const timing = { phone: seconds('--winner-moment', FOREST), desktop: forestSettings.awards.durationMs / MS_PER_SECOND };
  const seats = [drawing('podium-first', { label: T('end.seat.first') }), drawing('podium-second', { label: T('end.seat.second') }),
    drawing('podium-third', { label: T('end.seat.third') }), drawing('podium-fourth', { label: T('end.seat.fourth') })].join('\n');
  const ceremony = CEREMONY.map((k) => `<li>${T('end.ceremony.' + k, timing)}</li>`).join('');
  return `
    <figure class="st full"><figcaption>${T('end.rest')}</figcaption><div class="fe-podium">
${seats}
</div></figure>
    ${fig(T('end.ceremony.caption'), `<ul class="fe-rules">${ceremony}</ul>`)}
    ${REVIEW_ADDRESSES ? `<a class="a-card" href="${GAME_END}" target="_blank" rel="noopener">${T(GAME_END_LINK_WORD)}</a>` : ''}`;
}

export { gameEnd };
