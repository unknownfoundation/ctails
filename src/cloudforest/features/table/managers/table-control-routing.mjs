// A covered table accepts presses only on the active window or cover and the table controls.

import { findElement, main, table } from "../../../adapters/board-page.mjs";
import { showGameProblem } from "../../../adapters/notices.mjs";
import { readPageSelection } from "../../../adapters/page-lifecycle.mjs";
import {
	ACTION_ABANDON,
	ACTION_DRAW,
	ACTION_NAME_SUIT,
	ACTION_PAUSE,
	PAGE_SCREEN,
} from "../../../consts/game-vocabulary.mjs";
import { readPageScreen } from "../../../shared/page-screen.mjs";
import {
	isQuestionControl,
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
	writePreventedPressDefault,
	writeStoppedPressPropagation,
} from "../adapters/table-controls.mjs";
import { readTableCover } from "../adapters/table-elements.mjs";
import {
	CONTROL_CHOICE,
	CONTROL_END,
	CONTROL_HAND,
	CONTROL_LEAVE,
	CONTROL_REPLAY,
} from "../consts/table-vocabulary.mjs";
import { showEndConfirmation, showRulesFromTable } from "./pause.mjs";
import { onTableCardPress } from "./question-window.mjs";
import { applyWaitingHandToggle } from "./seats.mjs";
import { applyQuietFocus, applyStoredTableFocus } from "./table-focus.mjs";
import { startConfirmedRestart } from "./table-leaving.mjs";
import { isMotionBusy } from "./table-motion.mjs";
import { playing } from "./table-opening.mjs";
import { tableScene } from "./table-painting.mjs";
import {
	applyPlayIntent,
	startPlayingAgain,
} from "./table-session-actions.mjs";

const onPlayControlPress = (control, event) => {
	const kind = readPlayControlKind(control);
	if (kind === ACTION_DRAW) {
		const draw = tableScene.controls.find(
			({ action }) => action.type === ACTION_DRAW,
		)?.action;
		if (draw) return applyPlayIntent(draw.type, { seat: draw.seat });
		return;
	}
	if (kind === CONTROL_HAND) return applyWaitingHandToggle(control);
	if (kind === CONTROL_CHOICE && readPageSelection()) return;
	const button =
		kind === CONTROL_CHOICE ? readChoiceButton(control, findElement) : control;
	if (kind === CONTROL_CHOICE) applyQuietFocus(button);
	const card = readPressedCard(button);
	if (card) {
		const action = tableScene.controls.find(
			(candidateControl) => candidateControl.target === card.id,
		)?.action;
		return onTableCardPress({ button, event, row: card.row, action });
	}
	const move = readBoardMove(button);
	if (move) {
		const { type, ...fields } = move;
		return applyPlayIntent(type, fields);
	}
	const suit = readPressedSuit(button);
	if (suit) return applyPlayIntent(ACTION_NAME_SUIT, suit);
};

export const onTablePress = (event, findRulesLink = readRulesPress) => {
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
		writePreventedPressDefault(event);
		return showEndConfirmation();
	}
	const rules = findRulesLink(event);
	if (rules && isPlainPress) {
		writePreventedPressDefault(event);
		showRulesFromTable(readControlAddress(rules)).catch(showGameProblem);
		return;
	}
	const control = readTableControl(event);
	if (!control) return;
	writeStoppedPressPropagation(event);
	const leave = readLeaveControl(control);
	if (leave === CONTROL_LEAVE) return applyPlayIntent(ACTION_ABANDON);
	if (leave === CONTROL_REPLAY)
		return startConfirmedRestart(control).catch(showGameProblem);
	const command = readTableControlKind(control);
	if (command === ACTION_PAUSE) {
		if (readTableCover(table)) return startPlayingAgain();
		applyStoredTableFocus(control, event);
		return applyPlayIntent(ACTION_PAUSE);
	}
	if (command === CONTROL_END) return showEndConfirmation();
	if (command === ACTION_ABANDON) return applyPlayIntent(ACTION_ABANDON);
	if (readTableCover(table) || (isMotionBusy && !isQuestionControl(control)))
		return;
	return onPlayControlPress(control, event);
};
