// A lifted hand card stays readable until the next press.

import {
	bindPageLayerCloser,
	bindPageMainAction,
} from "../../../../shared/keyboard/keyboard.mjs";
import {
	findElement,
	pageDocument,
	selectElements,
	table,
	tablePauseButton,
} from "../../../adapters/board-page.mjs";
import {
	ACTION_PAUSE,
	GAME,
	PHASE_SUIT,
} from "../../../consts/game-vocabulary.mjs";
import {
	bindOutsideCardPressListener,
	hasLiftedCard,
	isTableHidden,
	readCollectMainAction,
	readQuestionMainAction,
} from "../adapters/card-controls.mjs";
import { isVisiblePlayTarget } from "../adapters/focus-controls.mjs";
import { paintClearedCardLifts } from "../views/card-presses.mjs";
import { isQuestionShowing } from "../views/table-cover.mjs";
import { isPauseShown } from "./pause.mjs";
import { questionWindow } from "./question-window.mjs";
import { applyStoredTableFocus } from "./table-focus.mjs";
import { playing } from "./table-opening.mjs";
import {
	applyPlayIntent,
	startPlayingAgain,
} from "./table-session-actions.mjs";

// Escape can resume the pause while keeping a required suit choice in place.
const applyTablePause = () => {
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
};

export const clearCardLifts = () => {
	paintClearedCardLifts(table, selectElements);
};

export const startCardPresses = (readEndingAction) => {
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
};
