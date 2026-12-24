// The deck badge follows the undealt cards.
import { tableScene } from "./table-painting.mjs";
import { table, $ } from "../../../board-page.mjs";
import { word } from "../../../adapters/script-words.mjs";
import { paintDeckStatus } from "../views/deck-status.mjs";

export function paintDecks(t) {
	const { decksLeft, isLastDeck, deck } = tableScene;
	const cardsLeft = deck.count;
	const counted = decksLeft !== undefined && cardsLeft > 0;
	paintDeckStatus(table, $, counted, () => ({
		count: word("clock.decksOf", {
			count: decksLeft,
			total: t.rules.game.deckRebuildLimit,
		}),
		description: isLastDeck
			? word("clock.lastDeck")
			: word("clock.decksLeft", { count: decksLeft }, decksLeft),
		isLastDeck,
		cards: String(cardsLeft),
		describeCards: () =>
			word("heap.cardsLeft", { count: cardsLeft }, cardsLeft),
	}));
}
