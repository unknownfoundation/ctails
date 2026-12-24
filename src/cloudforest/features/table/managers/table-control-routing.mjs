// A covered table accepts presses only on the active window or cover and the table controls.
import { PAGE_SCREEN } from "../../../consts/game-vocabulary.mjs";
import { playing, reviewing } from "./table-opening.mjs";
import { main, table, $ } from "../../../board-page.mjs";
import { confirmEndGame, openRulesFromTable } from "./pause.mjs";
import { showGameProblem } from "../../../adapters/parts.mjs";
import { sendPlay, resumePlaying } from "./table-session-actions.mjs";
import { ABANDON } from "../engine/table.mjs";
import { restartFromConfirmation } from "./table-leaving.mjs";
import { rememberTableFocus, focusQuiet } from "./focus.mjs";
import { motionBusy } from "./table-motion.mjs";
import { tableScene } from "./table-painting.mjs";
import { toggleWaitingHand } from "./seats.mjs";
import { pressTableCard } from "./question-window.mjs";
import { pressBoardControl } from "./deferred-board-views.mjs";
import { readTableCover } from "../views/table-cover.mjs";
import { readPageScreen } from "../../../shared/page-screen.mjs";
import { readPageSelection } from "../../../adapters/page-lifecycle.mjs";
import {
	capturePress,
	isQuestionControl,
	preventPress,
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

export function routeTablePress(event) {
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
		preventPress(event);
		return confirmEndGame();
	}
	const rules = readRulesPress(event);
	if (rules && !reviewing && isPlainPress) {
		preventPress(event);
		openRulesFromTable(readControlAddress(rules)).catch(showGameProblem);
		return;
	}
	const control = readTableControl(event);
	if (!control) return;
	capturePress(event);
	const leave = readLeaveControl(control);
	if (leave === "leave") return sendPlay(ABANDON);
	if (leave === "replay")
		return restartFromConfirmation(control).catch(showGameProblem);
	const command = readTableControlKind(control);
	if (command === "pause") {
		if (readTableCover(table)) return resumePlaying();
		rememberTableFocus(control, event);
		return sendPlay("pause");
	}
	if (command === "end") return confirmEndGame();
	if (command === "abandon") return sendPlay(ABANDON);
	if (readTableCover(table) || (motionBusy && !isQuestionControl(control)))
		return;
	const kind = readPlayControlKind(control);
	if (kind === "draw") {
		const draw = tableScene.controls.find(
			({ action }) => action.type === "draw",
		)?.action;
		if (draw) return sendPlay(draw.type, { seat: draw.seat });
		return;
	}
	if (kind === "hand") return toggleWaitingHand(control);
	if (kind === "choice" && readPageSelection()) return;
	const button = kind === "choice" ? readChoiceButton(control, $) : control;
	if (kind === "choice") focusQuiet(button);
	const card = readPressedCard(button);
	if (card) {
		const action = tableScene.controls.find(
			(control) => control.target === card.id,
		)?.action;
		return pressTableCard(button, event, card.row, action);
	}
	if (readBoardMove(button)) return pressBoardControl(button);
	const suit = readPressedSuit(button);
	if (suit) return sendPlay("nameSuit", suit);
}
