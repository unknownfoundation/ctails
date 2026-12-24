// A press outside a card and the next named action come from the page.
import { LIFTED_CARDS, PICK } from "../consts/table-markup.mjs";
export const hasLiftedCard = (table, $) => Boolean($(LIFTED_CARDS, table));

export function writeOutsideCardPressListener(page, onPress) {
	page.addEventListener("click", (event) => {
		if (!event.target.closest(PICK)) onPress();
	});
}

export const readQuestionMainAction = (dialog, $$, visible) =>
	$$('.show-ans, .confirm, [data-g-go="next"]', dialog).find(visible);

export const readCollectMainAction = (table, $$, visible) =>
	$$(".g-collect button[data-move]", table).find(visible);

export const isTableHidden = (table) => table.hidden;
