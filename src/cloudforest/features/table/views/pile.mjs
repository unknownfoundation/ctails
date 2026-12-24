// The heap uses the same configured measurements as the document head so its spacing stays aligned.
import { formatSuitWord } from "../../../shared/suit-words.mjs";
import { renderSuitShape } from "../../../shared/card.mjs";

const back = '<span class="cb"></span>';
const renderSuitButton = (suit, renderWord) =>
	`        <button class="action-button" type="button" data-suit="${suit}" aria-label="${renderWord(formatSuitWord(suit))}"><span>${renderSuitShape(suit, renderWord)}</span></button>`;

export const renderSuitChoice = ({
	renderWord,
	suitChoices,
}) => `  <div class="dialog-sheet name-suit" role="group" aria-labelledby="ns-h">
    <h2 id="ns-h"></h2>
    <div class="suits dialog-sheet-actions dialog-sheet-foot">
${suitChoices.map((suit) => renderSuitButton(suit, renderWord)).join("\n")}
    </div>
  </div>
`;

export const renderPile = ({
	renderWord,
	drawing,
	use,
	HEAP_DIMENSIONS_STYLE: heapDimensionsStyle,
	DECK_BACK_COUNT: deckBackCount,
}) => `  <div class="heap" style="${heapDimensionsStyle}">
    <div class="deck"><div class="stack">${back.repeat(deckBackCount)}<span class="deck-arrow" hidden aria-hidden="true">${use("deck-arrow", "", ' viewBox="0 0 24 24"')}</span><span class="pl count-badge deck-left" aria-hidden="true" hidden></span><button id="draw-card" type="button" aria-label="${renderWord("heap.draw")}" hidden></button></div><p class="lbl" data-label="heap.deck">${renderWord("heap.deck")}</p></div>
    <div class="pile">
      <div class="pile-stack">
        <span class="top-card"></span>
      </div>
    </div>
    <div class="timer">
      <span class="glow" aria-hidden="true"></span>
      <button class="lamp" data-animated-press type="button" id="lamp" aria-pressed="false">${drawing("lantern")}<span class="visually-hidden" data-label="tool.lamp">${renderWord("tool.lamp")}</span></button>
    </div>
  </div>

`;
