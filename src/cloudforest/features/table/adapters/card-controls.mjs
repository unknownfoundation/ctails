// A press outside a card and the next named action come from the page.
import { GAME } from "../../../consts/game-vocabulary.mjs";
import {
	LIFTED_CARDS,
	PICK,
	GAME_PANEL_SELECTOR_PREFIX,
	QUESTION_MAIN_ACTIONS,
} from "../consts/table-markup.mjs";

export const hasLiftedCard = (table, findElement) =>
	Boolean(findElement(LIFTED_CARDS, table));

export const bindOutsideCardPressListener = (page, onPress) => {
	page.addEventListener("click", (event) => {
		if (!event.target.closest(PICK)) onPress();
	});
};

export const readQuestionMainAction = (dialog, selectElements, visible) =>
	selectElements(QUESTION_MAIN_ACTIONS, dialog).find(visible);

export const readCollectMainAction = (table, selectElements, visible) =>
	selectElements(
		`${GAME_PANEL_SELECTOR_PREFIX + GAME.collect} button[data-move]`,
		table,
	).find(visible);

export const isTableHidden = (table) => table.hidden;
