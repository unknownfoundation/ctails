import {
	DECK_BADGE,
	DECK_STACK,
	DECKS_LEFT,
	DECKS_COUNT_CLASS,
	DECKS_WORDS_CLASS,
} from "../consts/table-markup.mjs";

export const paintDeckStatus = ({
	table,
	findElement,
	counted,
	readLabels,
}) => {
	const holder = findElement(DECKS_LEFT, table);
	const badge = findElement(`${DECK_STACK} ${DECK_BADGE}`, table);
	holder.hidden = !counted;
	badge.hidden = !counted;
	if (!counted) {
		badge.closest(DECK_STACK).removeAttribute("aria-description");
		return;
	}
	const { count, description, isLastDeck, cards, describeCards } = readLabels();
	findElement(`.${DECKS_COUNT_CLASS}`, holder).textContent = count;
	findElement(`.${DECKS_WORDS_CLASS}`, holder).textContent = description;
	holder.toggleAttribute("data-last-deck", isLastDeck);
	badge.textContent = cards;
	badge.toggleAttribute("data-last-deck", isLastDeck);
	badge.closest(DECK_STACK).setAttribute("aria-description", describeCards());
};
