// A press outside a card and the next named action come from the page.
import { LIFTED_CARDS, PICK } from "../consts/table-markup.mjs";
export const hasLiftedCard = (table, findElement) =>
	Boolean(findElement(LIFTED_CARDS, table));

export function writeOutsideCardPressListener(page, onPress) {
	page.addEventListener("click", (event) => {
		if (!event.target.closest(PICK)) onPress();
	});
}

export const readQuestionMainAction = (dialog, selectElements, visible) =>
	selectElements('.show-ans, .confirm, [data-g-go="next"]', dialog).find(
		visible,
	);

export const readCollectMainAction = (table, selectElements, visible) =>
	selectElements(".g-collect button[data-move]", table).find(visible);

export const isTableHidden = (table) => table.hidden;
