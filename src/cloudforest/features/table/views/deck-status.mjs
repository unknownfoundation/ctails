import { DECKS_LEFT, DECK_STACK, DECK_BADGE } from "../consts/table-markup.mjs";

export function paintDeckStatus({ table, findElement, counted, readLabels }) {
	const holder = findElement(DECKS_LEFT, table);
	const badge = findElement(`${DECK_STACK} ${DECK_BADGE}`, table);
	holder.hidden = !counted;
	if (badge) badge.hidden = !counted;
	if (!counted) {
		badge?.closest(DECK_STACK)?.removeAttribute("aria-description");
		return;
	}
	const { count, description, isLastDeck, cards, describeCards } = readLabels();
	findElement(".decks-count", holder).textContent = count;
	findElement(".decks-words", holder).textContent = description;
	holder.toggleAttribute("data-last-deck", isLastDeck);
	if (badge) {
		badge.textContent = cards;
		badge.toggleAttribute("data-last-deck", isLastDeck);
		badge
			.closest(DECK_STACK)
			?.setAttribute("aria-description", describeCards());
	}
}
