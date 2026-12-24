// The heap uses the same configured measurements as the document head so its spacing stays aligned.
import { suitWord } from "../../../shared/suit-words.mjs";
import { T } from "../../../pages/locales.mjs";
import { drawing, use } from "../../../pages/drawings.mjs";
import { DECK } from "../../../pages/page-settings.mjs";
import {
	HEAP_DIMENSIONS_STYLE,
	DECK_BACK_COUNT,
} from "../../../pages/table-dimensions.mjs";
import { suitShape } from "./card.mjs";

const back = '<span class="cb"></span>';
const suitButton = (s) =>
	`        <button class="action-button" type="button" data-suit="${s}" aria-label="${T(suitWord(s))}"><span>${suitShape(s)}</span></button>`;

// The suit chooser puts the leaf last and keeps the deck order for the other suits.
const selectSuitsInControlOrder = () =>
	DECK.playSuits.toSorted(
		(first, second) => Number(first === "leaf") - Number(second === "leaf"),
	);

export const renderSuitChoice =
	() => `  <div class="dialog-sheet name-suit" role="group" aria-labelledby="ns-h">
    <h2 id="ns-h"></h2>
    <div class="suits dialog-sheet-actions dialog-sheet-foot">
${selectSuitsInControlOrder().map(suitButton).join("\n")}
    </div>
  </div>
`;

export default () => `  <div class="heap" style="${HEAP_DIMENSIONS_STYLE}">
    <div class="deck"><div class="stack">${back.repeat(DECK_BACK_COUNT)}<span class="deck-arrow" hidden aria-hidden="true">${use("deck-arrow", "", ' viewBox="0 0 24 24"')}</span><span class="pl count-badge deck-left" aria-hidden="true" hidden></span><button id="draw-card" type="button" aria-label="${T("heap.draw")}" hidden></button></div><p class="lbl" data-label="heap.deck">${T("heap.deck")}</p></div>
    <div class="pile">
      <div class="pile-stack">
        <span class="top-card"></span>
      </div>
    </div>
    <div class="timer">
      <span class="glow" aria-hidden="true"></span>
      <button class="lamp" data-animated-press type="button" id="lamp" aria-pressed="false">${drawing("lantern")}<span class="visually-hidden" data-label="tool.lamp">${T("tool.lamp")}</span></button>
    </div>
  </div>

`;
