// The heap uses the same configured measurements as the document head so its spacing stays aligned.
import {
	LAMP_CONTROL_ID,
	DRAW_CARD,
	SUIT_HEADING_ID,
	DECK_BADGE_CLASS,
	GLOW_CLASS,
} from "../consts/table-markup.mjs";
import { formatSuitWord } from "../../../shared/suit-words.mjs";
import { renderSuitShape } from "../../../shared/card.mjs";

const CARD_BACK_MARKUP = '<span class="card-back"></span>';
const renderSuitButton = (suit, renderWord) =>
	`        <button class="action-button" type="button" data-suit="${suit}" aria-label="${renderWord(formatSuitWord(suit))}"><span>${renderSuitShape(suit, renderWord)}</span></button>`;

export const renderSuitChoice = ({
	renderWord,
	suitChoices,
}) => `  <div class="dialog-sheet name-suit" role="group" aria-labelledby="${SUIT_HEADING_ID}">
    <h2 id="${SUIT_HEADING_ID}"></h2>
    <div class="suits dialog-sheet-actions dialog-sheet-foot">
${suitChoices.map((suit) => renderSuitButton(suit, renderWord)).join("\n")}
    </div>
  </div>
`;

export const renderPile = ({
	renderWord,
	drawing,
	use,
	heapDimensionsStyle,
	deckBackCount,
}) => `  <div class="heap" style="${heapDimensionsStyle}">
    <div class="deck"><div class="stack">${CARD_BACK_MARKUP.repeat(deckBackCount)}<span class="deck-arrow" hidden aria-hidden="true">${use("deck-arrow", "", ' viewBox="0 0 24 24"')}</span><span class="place-mark count-badge ${DECK_BADGE_CLASS}" aria-hidden="true" hidden></span><button id="${DRAW_CARD}" type="button" aria-label="${renderWord("heap.draw")}" hidden></button></div><p class="deck-label" data-label="heap.deck">${renderWord("heap.deck")}</p></div>
    <div class="pile">
      <div class="pile-stack">
        <span class="top-card"></span>
      </div>
    </div>
    <div class="timer">
      <span class="${GLOW_CLASS}" aria-hidden="true"></span>
      <button class="lamp" data-animated-press type="button" id="${LAMP_CONTROL_ID}" aria-pressed="false">${drawing("lantern")}<span class="visually-hidden" data-label="tool.lamp">${renderWord("tool.lamp")}</span></button>
    </div>
  </div>

`;
