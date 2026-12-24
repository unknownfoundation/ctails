// Read what a play step receives from the view before it, and settle the question window once the step has been painted.
import { table } from "../../../adapters/board-page.mjs";
import {
	ACTION_NEXT,
	EVENT_STARTED,
	EVENT_TURN_OPENED,
	GAME,
} from "../../../consts/game-vocabulary.mjs";
import {
	MOVE_BOARD_DEAL,
	MOVE_DEAL,
	MOVE_GATHER,
	MOVE_TAKE,
} from "../consts/table-vocabulary.mjs";
import { paintTableRebuild } from "../views/playing-table.mjs";
import { isQuestionHidden } from "../views/table-cover.mjs";
import {
	applyStoredQuestionFocus,
	questionWindow,
} from "./question-window.mjs";
import { clearTablePauseFocus } from "./table-focus.mjs";
import { measureHandsBeforeDraw } from "./table-motion.mjs";

export const buildTransitionReceipts = ({
	events,
	moves,
	draws,
	previousView,
}) => {
	const started = events.some((event) => event.type === EVENT_STARTED);
	const handover =
		!started && events.some((event) => event.type === EVENT_TURN_OPENED);
	const receivingSeat =
		handover && draws.length ? previousView?.turnSeat : null;
	const deal = moves.filter(
		(move) => move.kind === MOVE_DEAL || move.kind === MOVE_BOARD_DEAL,
	);
	const receipts = deal.map((move) => move.card);
	return { started, handover, receivingSeat, deal, receipts };
};

export const applyTransitionMotionStart = (
	tablePosition,
	action,
	tableScene,
) => {
	const lastCardStep = tablePosition.game === GAME.lastCard && action;
	const playsEffect =
		lastCardStep === ACTION_NEXT &&
		!tablePosition.question &&
		!isQuestionHidden(questionWindow);
	const { moves, cues } = tableScene;
	if (moves.some((move) => move.kind === MOVE_GATHER)) paintTableRebuild(table);
	const draws = moves
		.filter((move) => move.kind === MOVE_TAKE)
		.map((move) => move.card);
	const beforeDraw =
		draws.length && tablePosition.rules.game.handSize
			? measureHandsBeforeDraw()
			: null;
	return { lastCardStep, playsEffect, moves, cues, draws, beforeDraw };
};

export const applyQuestionReceipt = (
	tablePosition,
	{ question, questionMotion, priorQuestionFocus },
	session,
) => {
	if (
		question &&
		!session.table.covers.length &&
		!isQuestionHidden(questionWindow)
	) {
		session.applyQuestionShown(tablePosition);
		if (questionMotion) {
			clearTablePauseFocus();
			applyStoredQuestionFocus(question.phase, priorQuestionFocus);
		}
	}
};
