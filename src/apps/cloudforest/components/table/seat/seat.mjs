// The plate keeps the player’s list beside the rest of their standing.
import { E } from '../../../../../../scripts/build/escape.mjs';
import { T, figureMark } from '../../../../../cloudforest/build/locales.mjs';
import { use } from '../../../../../cloudforest/build/drawings.mjs';
import { PORTRAITS } from '../../../../../cloudforest/build/paths.mjs';
import { SEATS, findPlayer, resolvePlayerWordKey, findTableCard, assembleCard } from '../../../../../cloudforest/build/content.mjs';
import { handFace } from '../../../../../cloudforest/build/page-data.mjs';
import { card } from '../../../../../cloudforest/views/table/card.mjs';
import { markedPlace } from '../../shared/score/score.mjs';

const PORTRAIT = 72;
const FOUR = 'four';
const FIRST = 1;

const portrait = animal => `<span class="portrait"><img src="${PORTRAITS}${animal}.svg" alt="" width="${PORTRAIT}" height="${PORTRAIT}"></span>`;

function plate(s, p) {
  const me = findPlayer(s.player);
  const place = s.place[FOUR], first = place === FIRST ? ' first' : '';

  const animalKey = 'review.animals.' + me.animal;
  const name = `<b id="n${p}" data-label="${resolvePlayerWordKey(me)}">${T(resolvePlayerWordKey(me))}</b>`;
  const animal = `<span class="vh" data-label="seat.portrait" data-label-fill='{"animal":{"label":"${animalKey}"}}'>${T('seat.portrait', {animal:T(animalKey)})}</span>`;
  return `    <div class="plate">
      <span class="portraits">${portrait(me.animal)}<span class="pl${first}" hidden aria-hidden="true" data-sample ${figureMark(place)}>${place}</span></span>
      <div class="who" data-sample>${T('seat.withPortrait',{name, portrait:animal})}</div>
      <div class="stand" data-sample><p class="pts"><span class="place${first}" data-places="${E(JSON.stringify(s.place))}">${markedPlace(place)}</span><span class="score" id="rung-${p}"></span><span class="answer-counts"></span><span class="hand-count" id="hand-count-${p}"></span></p></div>
      <ul class="collect-aim plate-bar" aria-label="${T('collect.aim')}" hidden></ul>
      <span class="rung-bar plate-bar" hidden><progress aria-labelledby="n${p} rung-${p}"></progress></span>
      <button class="hand-toggle" type="button" aria-labelledby="n${p}" aria-describedby="hand-count-${p}" aria-controls="hand-${p}" aria-expanded="false">${use('i-next')}</button>
    </div>`;
}

function handItem(h, turn) {
  const written = findTableCard(h.card), c = handFace(h, written) ?? assembleCard(written);
  const attrs = (h.state ? ` class="${h.state}"` : '') + (h.play ? ` data-card="${h.play}"` : '');
  const face = card(c, { playable: turn && h.playable });
  const inner = turn ? `<button class="pick" type="button">${face}${h.playable ? `<span class="vh" data-label="card.playable">${T('card.playable')}</span>` : ''}</button>` : face;
  return `      <li${attrs}>${inner}</li>`;
}

function seat(s, i) {
  const p = i + 1, turn = i === 0, me = findPlayer(s.player);
  return `  <section class="seat${turn ? ' is-turn' : ''}" data-at="${s.at}" data-p="${p}" aria-labelledby="n${p}">
${plate(s, p)}
    <ul class="hand" id="hand-${p}" tabindex="0" aria-label="${T('seat.hand', { name: T(resolvePlayerWordKey(me)) })}">
${s.hand.map(h => handItem(h, turn)).join('\n')}
    </ul>
  </section>

`;
}

export default () => SEATS.map(seat).join('');
