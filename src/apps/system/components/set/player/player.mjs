// A player: the animal in its medallion, placed and never restyled. Cloud Balloon's has no name (a quiz has one
// person); Cloud Forest’s seat pairs it with a name.
import { E } from '../../../build/html.mjs';
import { T } from '../../../build/locales.mjs';
import { ANIMALS } from '../../../build/paths.mjs';
import { sampleRef, SAMPLES } from '../../../build/content.mjs';
import { count } from '../../../build/tokens.mjs';
import { fig } from '../../sheet/dresses/dresses.mjs';

const NAME_WIDTH = '--name-w';
const PORTRAIT = 64;

const portraitImg = (animal, size) => `<img class="portrait" src="${ANIMALS}${animal}.svg" alt="" width="${size}" height="${size}">`;

function player(p, { seats }) {
  const P = SAMPLES.players;
  if (!seats) return fig(T('player.basket'), `<p class="player">${portraitImg(P.quiz.animal, PORTRAIT)}<span class="soft">${T('player.noName')}</span></p>`);
  const [one] = P.seats;
  return fig(T('player.alone', { n: count(NAME_WIDTH) }), `<p class="player">${portraitImg(one.animal, PORTRAIT)}<span class="player-name" data-editorial="${sampleRef(one, 'name')}">${E(one.name)}</span></p>`);
}

export { player };
