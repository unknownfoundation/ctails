// EDGE INVENT INJECT NAME COMMENT FLOW SHAPE ERROR ESCAPE MODULE DEAD
import { suitWord } from '../../../lib/deck.mjs';
import { T } from '../../../build/locales.mjs';
import { drawing, use } from '../../../build/drawings.mjs';
import { TABLE_LAYOUT } from '../../../build/config.mjs';
import { ruleBook } from '../../../build/page-data.mjs';
import { suitShape } from '../../shared/card/card.mjs';
import { clockReading } from '../../../build/figures.mjs';

// the backs of the deck's stack
const STACK = 3;
const back = '<span class="cb"></span>';
const suitButton = (s) => `        <button class="btn" type="button" data-suit="${s}" aria-label="${T(suitWord(s))}"><span>${suitShape(s)}</span></button>`;

const SUIT_KEYS = ['cone','acorn','mushroom','leaf'];

export const suitChoice = () => `  <div class="family-sheet name-suit" role="group" aria-labelledby="ns-h">
    <h2 id="ns-h"></h2>
    <div class="suits family-sheet-actions family-sheet-foot">
${SUIT_KEYS.map(suitButton).join('\n')}
    </div>
  </div>
`;

export default () => `  <div class="heap" style="--deck-arrow-size:${TABLE_LAYOUT.centre.deckArrow.size}px;--deck-arrow-travel:${TABLE_LAYOUT.centre.deckArrow.travel}px;--deck-arrow-gap:${TABLE_LAYOUT.air}px">
    <div class="deck"><div class="stack">${back.repeat(STACK)}<span class="deck-arrow" hidden aria-hidden="true">${use('deck-arrow','',' viewBox="0 0 24 24"')}</span><span class="pl count-badge deck-left" aria-hidden="true" hidden></span><button id="draw-card" type="button" aria-label="${T('heap.draw')}" hidden></button></div><p class="lbl" data-label="heap.deck">${T('heap.deck')}</p></div>
    <div class="pile">
      <div class="pile-stack">
        <span class="top-card"></span>
      </div>
    </div>
    <div class="timer">
      <span class="glow" aria-hidden="true"></span>
      <button class="lamp" data-animated-press type="button" id="lamp" aria-pressed="false">${drawing('lantern')}<span class="vh" data-label="tool.lamp">${T('tool.lamp')}</span></button>
      <p class="time"><span class="vh" data-label="timer.name">${T('timer.name')}</span> ${clockReading(ruleBook.shared.timer.chosen, {className:'t-set', setting: 'cloudforest/config#shared.timer.chosen'})}<span class="t-stop" data-label="timer.stopped">${T('timer.stopped')}</span> </p>
    </div>
  </div>

`;
