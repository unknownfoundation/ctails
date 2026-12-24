// A covered table accepts presses only on the active window or cover and the table controls.
import { PAGE_SCREEN, ACTION_PAUSE } from "../../../consts/game-vocabulary.mjs";
import { playing, reviewing } from "./table-opening.mjs";
import { main, table, findElement } from "../../../board-page.mjs";
import { showEndConfirmation, showRulesFromTable } from "./pause.mjs";
import { showGameProblem } from "../../../adapters/parts.mjs";
import {
	applyPlayIntent,
	startPlayingAgain,
} from "./table-session-actions.mjs";
import { ABANDON } from "../engine/table.mjs";
import { startConfirmedRestart } from "./table-leaving.mjs";
import { applyStoredTableFocus, focusQuiet } from "./focus.mjs";
import { isMotionBusy } from "./table-motion.mjs";
import { tableScene } from "./table-painting.mjs";
import { applyWaitingHandToggle } from "./seats.mjs";
import { onTableCardPress } from "./question-window.mjs";
import { onBoardControlPress } from "./deferred-board-views.mjs";
import { readTableCover } from "../views/table-cover.mjs";
import { readPageScreen } from "../../../shared/page-screen.mjs";
import { readPageSelection } from "../../../adapters/page-lifecycle.mjs";
import {
	stopPressPropagation,
	isQuestionControl,
	stopPressDefault,
	readBoardMove,
	readChoiceButton,
	readControlAddress,
	readFamilyPress,
	readLeaveControl,
	readPlayControlKind,
	readPressedCard,
	readPressedSuit,
	readRulesPress,
	readTableControl,
	readTableControlKind,
} from "../adapters/table-controls.mjs";

export function onTablePress(event) {
	if (
		!playing?.table ||
		playing.table.endReason ||
		readPageScreen(main) !== PAGE_SCREEN.play
	)
		return;
	const isPlainPress =
		event.button === 0 &&
		!event.metaKey &&
		!event.ctrlKey &&
		!event.shiftKey &&
		!event.altKey;
	const home = readFamilyPress(event);
	if (home && isPlainPress) {
		stopPressDefault(event);
		return showEndConfirmation();
	}
	const rules = readRulesPress(event);
	if (rules && !reviewing && isPlainPress) {
		stopPressDefault(event);
		showRulesFromTable(readControlAddress(rules)).catch(showGameProblem);
		return;
	}
	const control = readTableControl(event);
	if (!control) return;
	stopPressPropagation(event);
	const leave = readLeaveControl(control);
	if (leave === "leave") return applyPlayIntent(ABANDON);
	if (leave === "replay")
		return startConfirmedRestart(control).catch(showGameProblem);
	const command = readTableControlKind(control);
	if (command === "pause") {
		if (readTableCover(table)) return startPlayingAgain();
		applyStoredTableFocus(control, event);
		return applyPlayIntent(ACTION_PAUSE);
	}
	if (command === "end") return showEndConfirmation();
	if (command === "abandon") return applyPlayIntent(ABANDON);
	if (readTableCover(table) || (isMotionBusy && !isQuestionControl(control)))
		return;
	return onPlayControlPress(control, event);
}

function onPlayControlPress(control, event) {
	const kind = readPlayControlKind(control);
	if (kind === "draw") {
		const draw = tableScene.controls.find(
			({ action }) => action.type === "draw",
		)?.action;
		if (draw) return applyPlayIntent(draw.type, { seat: draw.seat });
		return;
	}
	if (kind === "hand") return applyWaitingHandToggle(control);
	if (kind === "choice" && readPageSelection()) return;
	const button =
		kind === "choice" ? readChoiceButton(control, findElement) : control;
	if (kind === "choice") focusQuiet(button);
	const card = readPressedCard(button);
	if (card) {
		const action = tableScene.controls.find(
			(candidateControl) => candidateControl.target === card.id,
		)?.action;
		return onTableCardPress({ button, event, row: card.row, action });
	}
	if (readBoardMove(button)) return onBoardControlPress(button);
	const suit = readPressedSuit(button);
	if (suit) return applyPlayIntent("nameSuit", suit);
}
