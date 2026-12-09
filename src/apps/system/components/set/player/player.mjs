// A player: the animal in its medallion, placed and never restyled. Cloud Balloon's has no name (a quiz has one
// person); Cloud Forest’s seat pairs it with a name.
import { escapeHtmlValue } from '../../../build/html.mjs';
import { renderWord } from '../../../build/locales.mjs';
import { PORTRAIT_SIZE, renderPortrait } from './portrait.mjs';
import { sampleRef, SAMPLES } from '../../../build/content.mjs';
import { readTokenCount } from '../../../build/tokens.mjs';
import { renderFigure } from '../../sheet/dresses/dresses.mjs';

const NAME_WIDTH = '--name-w';
function player(p, { seats }) {
  const P = SAMPLES.players;
  if (!seats) return renderFigure(renderWord('player.basket'), `<p class="player">${renderPortrait(P.quiz.animal, PORTRAIT_SIZE, 'portrait')}<span class="soft">${renderWord('player.noName')}</span></p>`);
  const [one] = P.seats;
  return renderFigure(renderWord('player.alone', { n: readTokenCount(NAME_WIDTH) }), `<p class="player">${renderPortrait(one.animal, PORTRAIT_SIZE, 'portrait')}<span class="player-name" data-editorial="${sampleRef(one, 'name')}">${escapeHtmlValue(one.name)}</span></p>`);
}

export { player };
