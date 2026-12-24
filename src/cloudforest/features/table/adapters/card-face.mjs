import { CARD, CARD_CAPTION, CARD_RANK } from "../consts/table-markup.mjs";

export const readCardFace = (row, findElement) => findElement(CARD, row);

export const readCardNameFields = (card, findElement) => {
	if (card.matches(".collect-face,.last-card-face"))
		return { hasOwnName: true, name: card.getAttribute("aria-label") };
	return {
		hasOwnName: false,
		rank: findElement(CARD_RANK, card).textContent.trim(),
		caption: findElement(CARD_CAPTION, card)?.textContent.trim(),
		kind: card.dataset.kind,
	};
};
