import { CARD, CARD_CAPTION, CARD_RANK } from "../consts/table-markup.mjs";

export const readCardFace = (row, $) => $(CARD, row);

export function readCardNameFields(card, $) {
	if (card.matches(".collect-face,.last-card-face"))
		return { hasOwnName: true, name: card.getAttribute("aria-label") };
	return {
		hasOwnName: false,
		rank: $(CARD_RANK, card).textContent.trim(),
		caption: $(CARD_CAPTION, card)?.textContent.trim(),
		kind: card.dataset.kind,
	};
}
