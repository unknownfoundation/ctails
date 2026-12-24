import { LIFTED_CARDS } from "../consts/table-markup.mjs";

export function paintClearedCardLifts(table, selectElements) {
	for (const card of selectElements(LIFTED_CARDS, table))
		card.classList.remove("picked");
}
