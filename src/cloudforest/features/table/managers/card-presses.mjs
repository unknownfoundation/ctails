// A lifted hand card stays readable until the next press.
import {
	$$,
	table,
	$,
	tablePauseButton,
	pageDocument,
} from "../../../board-page.mjs";
import {
	registerPageLayerCloser,
	registerPageMainAction,
} from "../../../../shared/keyboard/keyboard.mjs";
import { questionWindow } from "./question-window.mjs";
import { sendPlay, resumePlaying } from "./table-session-actions.mjs";
import { playing } from "./table-opening.mjs";
import { rememberTableFocus, isVisiblePlayTarget } from "./focus.mjs";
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
import { clearLiftedCards } from "../views/card-presses.mjs";

export function lowerLiftedCards() {
	clearLiftedCards(table, $$);
}
export function initializeCardPresses(readEndingAction) {
	registerPageLayerCloser(() => {
		if (isQuestionShowing(questionWindow)) {
			sendPlay("pause");
			return true;
		}
		if (hasLiftedCard(table, $)) {
			lowerLiftedCards();
			return true;
		}
		return toggleTablePause();
	});
	writeOutsideCardPressListener(pageDocument, lowerLiftedCards);
	registerPageMainAction(() => {
		const endingAction = readEndingAction();
		if (endingAction !== undefined) return endingAction;
		if (pauseShown) return resumePlaying;
		if (isQuestionShowing(questionWindow))
			return readQuestionMainAction(questionWindow, $$, isVisiblePlayTarget);
		if (playing?.table?.game === GAME.collect)
			return readCollectMainAction(table, $$, isVisiblePlayTarget);
		return null;
	});
}

// Escape can resume the pause while keeping a required suit choice in place.
function toggleTablePause() {
	const covers = playing?.table?.covers;
	if (!covers || playing.table.endReason || isTableHidden(table)) return false;
	if (!covers.length) {
		if (playing.table.phase === "suit") return false;
		rememberTableFocus(tablePauseButton);
		sendPlay("pause");
		return true;
	}
	resumePlaying();
	return true;
}
