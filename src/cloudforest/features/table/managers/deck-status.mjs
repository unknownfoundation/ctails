// The deck badge follows the undealt cards.

import { findElement, table } from "../../../adapters/board-page.mjs";
import { formatWord } from "../../../shared/script-word-book.mjs";
import { paintDeckStatus } from "../views/deck-status.mjs";
import { tableScene } from "./table-painting.mjs";

export const applyDecks = (tablePosition) => {
	const { decksLeft, isLastDeck, deck } = tableScene;
	const cardsLeft = deck.count;
	const counted = decksLeft !== undefined && deck.shown;
	paintDeckStatus({
		table,
		findElement,
		counted,
		readLabels: () => ({
			count: formatWord("clock.decksOf", {
				count: decksLeft,
				total: tablePosition.rules.game.deckCount,
			}),
			description: isLastDeck
				? formatWord("clock.lastDeck")
				: formatWord("clock.decksLeft", { count: decksLeft }, decksLeft),
			isLastDeck,
			cards: String(cardsLeft),
			describeCards: () =>
				formatWord("heap.cardsLeft", { count: cardsLeft }, cardsLeft),
		}),
	});
};
