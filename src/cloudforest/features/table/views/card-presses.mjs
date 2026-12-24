import { LIFTED_CARDS } from "../consts/table-markup.mjs";

export function clearLiftedCards(table, $$) {
	for (const card of $$(LIFTED_CARDS, table)) card.classList.remove("picked");
}
