// The deck badge follows the undealt cards.
import { tableScene } from "./table-painting.mjs";
import { table, findElement } from "../../../board-page.mjs";
import { formatWord } from "../../../adapters/script-words.mjs";
import { paintDeckStatus } from "../views/deck-status.mjs";

export function paintDecks(tablePosition) {
	const { decksLeft, isLastDeck, deck } = tableScene;
	const cardsLeft = deck.count;
	const counted = decksLeft !== undefined && cardsLeft > 0;
	paintDeckStatus({
		table,
		findElement,
		counted,
		readLabels: () => ({
			count: formatWord("clock.decksOf", {
				count: decksLeft,
				total: tablePosition.rules.game.deckRebuildLimit,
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
}
