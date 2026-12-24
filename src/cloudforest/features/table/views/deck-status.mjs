import { DECKS_LEFT, DECK_STACK } from "../consts/table-markup.mjs";

export function paintDeckStatus(table, $, counted, readLabels) {
	const holder = $(DECKS_LEFT, table);
	const badge = $(DECK_STACK + " .deck-left", table);
	holder.hidden = !counted;
	if (badge) badge.hidden = !counted;
	if (!counted) {
		badge?.closest(DECK_STACK)?.removeAttribute("aria-description");
		return;
	}
	const { count, description, isLastDeck, cards, describeCards } = readLabels();
	$(".decks-count", holder).textContent = count;
	$(".decks-words", holder).textContent = description;
	holder.toggleAttribute("data-last-deck", isLastDeck);
	if (badge) {
		badge.textContent = cards;
		badge.toggleAttribute("data-last-deck", isLastDeck);
		badge
			.closest(DECK_STACK)
			?.setAttribute("aria-description", describeCards());
	}
}
