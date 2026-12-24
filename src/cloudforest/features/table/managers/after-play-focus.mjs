// After a play receipt, focus follows the currently available action.
import { pageDocument, table } from "../../../adapters/board-page.mjs";
import { readBoardViews } from "../../../adapters/board-script.mjs";
import { ACTION_RESUME } from "../../../consts/game-vocabulary.mjs";
import {
	isVisiblePlayTarget,
	readDrawControl,
	readTableHeading,
} from "../adapters/focus-controls.mjs";
import { PICK, SUITS_BUTTON } from "../consts/table-markup.mjs";
import { isQuestionHidden } from "../views/table-cover.mjs";
import { questionWindow } from "./question-window.mjs";
import { readTableTurnSeat } from "./seats.mjs";
import {
	applyPlayFocus,
	applyStoredTableFocusTarget,
	tablePauseFocus,
} from "./table-focus.mjs";
import { tableScene } from "./table-painting.mjs";

export const applyAfterPlayFocus = (tablePosition, { action, handover }) => {
	if (
		action === ACTION_RESUME &&
		(!isQuestionHidden(questionWindow) ||
			(tablePauseFocus && applyStoredTableFocusTarget()))
	)
		return;
	readBoardViews().applyTableActionFocus(tablePosition, {
		table,
		seat: readTableTurnSeat(),
		drawButton: readDrawControl(pageDocument),
		focusTarget: tableScene.focus,
		heading: readTableHeading(pageDocument),
		handover,
		action,
		pickSelector: PICK,
		suitSelector: SUITS_BUTTON,
		isVisiblePlayTarget,
		applyPlayFocus,
	});
};
