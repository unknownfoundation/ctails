// A lifted hand card stays readable until the next press.
import {
	selectElements,
	table,
	findElement,
	tablePauseButton,
	pageDocument,
} from "../../../board-page.mjs";
import {
	bindPageLayerCloser,
	bindPageMainAction,
} from "../../../../shared/keyboard/keyboard.mjs";
import { questionWindow } from "./question-window.mjs";
import {
	applyPlayIntent,
	startPlayingAgain,
} from "./table-session-actions.mjs";
import { playing } from "./table-opening.mjs";
import { applyStoredTableFocus, isVisiblePlayTarget } from "./focus.mjs";
import { pauseShown } from "./pause.mjs";
import { GAME } from "../../../consts/game-vocabulary.mjs";
import { isQuestionShowing } from "../views/table-cover.mjs";
import {
	writeOutsideCardPressListener,
	hasLiftedCard,
	isTableHidden,
	readCollectMainAction,
	readQuestionMainAction,
} from "../adapters/card-controls.mjs";
import { paintClearedCardLifts } from "../views/card-presses.mjs";

export function clearCardLifts() {
	paintClearedCardLifts(table, selectElements);
}
export function startCardPresses(readEndingAction) {
	bindPageLayerCloser(() => {
		if (isQuestionShowing(questionWindow)) {
			applyPlayIntent("pause");
			return true;
		}
		if (hasLiftedCard(table, findElement)) {
			clearCardLifts();
			return true;
		}
		return applyTablePause();
	});
	writeOutsideCardPressListener(pageDocument, clearCardLifts);
	bindPageMainAction(() => {
		const endingAction = readEndingAction();
		if (endingAction !== undefined) return endingAction;
		if (pauseShown) return startPlayingAgain;
		if (isQuestionShowing(questionWindow))
			return readQuestionMainAction(
				questionWindow,
				selectElements,
				isVisiblePlayTarget,
			);
		if (playing?.table?.game === GAME.collect)
			return readCollectMainAction(table, selectElements, isVisiblePlayTarget);
		return null;
	});
}

// Escape can resume the pause while keeping a required suit choice in place.
function applyTablePause() {
	const covers = playing?.table?.covers;
	if (!covers || playing.table.endReason || isTableHidden(table)) return false;
	if (!covers.length) {
		if (playing.table.phase === "suit") return false;
		applyStoredTableFocus(tablePauseButton);
		applyPlayIntent("pause");
		return true;
	}
	startPlayingAgain();
	return true;
}
