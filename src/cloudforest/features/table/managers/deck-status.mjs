// The deck badge follows the undealt cards.
import { tableScene } from "./table-painting.mjs";
import { $, table } from "../../../board-page.mjs";
import { DECKS_LEFT, DECK_STACK } from "../../../consts/table-markup.mjs";
import { word } from "../../../adapters/script-words.mjs";

export function paintDecks(t) {
	const { decksLeft, isLastDeck, deck } = tableScene;
	const cardsLeft = deck.count;
	const holder = $(DECKS_LEFT, table),
		badge = $(DECK_STACK + " .deck-left", table);
	const counted = decksLeft !== undefined && cardsLeft > 0;
	holder.hidden = !counted;
	if (badge) badge.hidden = !counted;
	if (!counted) {
		badge?.closest(DECK_STACK)?.removeAttribute("aria-description");
		return;
	}
	$(".decks-count", holder).textContent = word("clock.decksOf", {
		count: decksLeft,
		total: t.rules.game.deckRebuildLimit,
	});
	$(".decks-words", holder).textContent = isLastDeck
		? word("clock.lastDeck")
		: word("clock.decksLeft", { count: decksLeft }, decksLeft);
	holder.toggleAttribute("data-last-deck", isLastDeck);
	if (badge) {
		badge.textContent = String(cardsLeft);
		badge.toggleAttribute("data-last-deck", isLastDeck);
		badge
			.closest(DECK_STACK)
			?.setAttribute(
				"aria-description",
				word("heap.cardsLeft", { count: cardsLeft }, cardsLeft),
			);
	}
}
