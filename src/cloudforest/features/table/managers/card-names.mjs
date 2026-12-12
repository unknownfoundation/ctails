// Spoken names follow the printed rank and caption.
import { $ } from "../../../board-page.mjs";
import {
	CARD,
	CARD_RANK,
	CARD_CAPTION,
} from "../../../consts/table-markup.mjs";
import { word } from "../../../adapters/script-words.mjs";

export function cardOf(row) {
	return $(CARD, row);
}
export function cardName(card) {
	if (card.matches(".collect-face,.last-card-face"))
		return card.getAttribute("aria-label");
	const rank = $(CARD_RANK, card).textContent.trim();
	const caption = $(CARD_CAPTION, card)?.textContent.trim();
	return spokenCardName(rank, card.dataset.kind, caption);
}
function spokenCardName(rank, kind, caption) {
	const card = word("announce.card", { rank, kind: word("kind." + kind) });
	return word("announce.cardCaption", { card, caption });
}
