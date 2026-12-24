import { LIFTED_CARDS, PICKED_CLASS } from "../consts/table-markup.mjs";

export const paintClearedCardLifts = (table, selectElements) => {
	for (const card of selectElements(LIFTED_CARDS, table))
		card.classList.remove(PICKED_CLASS);
};
