// The heap uses the same configured measurements as the document head so its spacing stays aligned.

import { renderSuitShape } from "../../../shared/card.mjs";
import { formatSuitWord } from "../../../shared/suit-words.mjs";
import {
	DECK_BADGE_CLASS,
	DECK_CLASS,
	DRAW_CARD,
	GLOW_CLASS,
	HEAP_CLASS,
	LAMP_CONTROL_ID,
	NAME_SUIT_CLASS,
	PILE_CLASS,
	PILE_STACK_CLASS,
	STACK_CLASS,
	SUIT_HEADING_ID,
	TIMER_CLASS,
	TOP_CARD_CLASS,
	DECK_ARROW_CLASS,
	SUITS_CLASS,
} from "../consts/table-markup.mjs";

const CARD_BACK_MARKUP = '<span class="card-back"></span>';

const renderSuitButton = (suit, renderWord) =>
	`        <button class="action-button" type="button" data-suit="${suit}" aria-label="${renderWord(formatSuitWord(suit))}"><span>${renderSuitShape(suit, renderWord)}</span></button>`;

export const renderSuitChoice = ({
	renderWord,
	suitChoices,
}) => `  <div class="dialog-sheet ${NAME_SUIT_CLASS}" role="group" aria-labelledby="${SUIT_HEADING_ID}">
    <h2 id="${SUIT_HEADING_ID}"></h2>
    <div class="${SUITS_CLASS} dialog-sheet-actions dialog-sheet-foot">
${suitChoices.map((suit) => renderSuitButton(suit, renderWord)).join("\n")}
    </div>
  </div>
`;

export const renderPile = ({
	renderWord,
	renderDrawing,
	use,
	heapDimensionsStyle,
	deckBackCount,
}) => `  <div class="${HEAP_CLASS}" style="${heapDimensionsStyle}">
    <div class="${DECK_CLASS}"><div class="${STACK_CLASS}">${CARD_BACK_MARKUP.repeat(deckBackCount)}<span class="${DECK_ARROW_CLASS}" hidden aria-hidden="true">${use("deck-arrow", "", ' viewBox="0 0 24 24"')}</span><span class="place-mark count-badge ${DECK_BADGE_CLASS}" aria-hidden="true" hidden></span><button id="${DRAW_CARD}" type="button" aria-label="${renderWord("heap.draw")}" hidden></button></div><p class="deck-label" data-label="heap.deck">${renderWord("heap.deck")}</p></div>
    <div class="${PILE_CLASS}">
      <div class="${PILE_STACK_CLASS}">
        <span class="${TOP_CARD_CLASS}"></span>
      </div>
    </div>
    <div class="${TIMER_CLASS}">
      <span class="${GLOW_CLASS}" aria-hidden="true"></span>
      <button class="lamp" data-animated-press type="button" id="${LAMP_CONTROL_ID}" aria-pressed="false">${renderDrawing("lantern")}<span class="visually-hidden" data-label="tool.lamp">${renderWord("tool.lamp")}</span></button>
    </div>
  </div>

`;
