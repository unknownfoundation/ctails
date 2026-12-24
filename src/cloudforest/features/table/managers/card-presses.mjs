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
import { applyStoredTableFocus } from "./focus.mjs";
import { isVisiblePlayTarget } from "../adapters/focus-controls.mjs";
import { isPauseShown } from "./pause.mjs";
import {
	GAME,
	PHASE_SUIT,
	ACTION_PAUSE,
} from "../../../consts/game-vocabulary.mjs";
import { isQuestionShowing } from "../views/table-cover.mjs";
import {
	bindOutsideCardPressListener,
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
			applyPlayIntent(ACTION_PAUSE);
			return true;
		}
		if (hasLiftedCard(table, findElement)) {
			clearCardLifts();
			return true;
		}
		return applyTablePause();
	});
	bindOutsideCardPressListener(pageDocument, clearCardLifts);
	bindPageMainAction(() => {
		const endingAction = readEndingAction();
		if (endingAction !== undefined) return endingAction;
		if (isPauseShown) return startPlayingAgain;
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
		if (playing.table.phase === PHASE_SUIT) return false;
		applyStoredTableFocus(tablePauseButton);
		applyPlayIntent(ACTION_PAUSE);
		return true;
	}
	startPlayingAgain();
	return true;
}
