// Read what a play step receives from the view before it, and settle the question window once the step has been painted.
import { table } from "../../../board-page.mjs";
import { ACTION_NEXT, GAME } from "../../../consts/game-vocabulary.mjs";
import { paintTableRebuild } from "../views/playing-table.mjs";
import { isQuestionHidden } from "../views/table-cover.mjs";
import { clearTablePauseFocus } from "./focus.mjs";
import {
	focusStoredQuestionTarget,
	questionWindow,
} from "./question-window.mjs";
import { measureHandsBeforeDraw } from "./table-motion.mjs";
import { playing } from "./table-opening.mjs";

export function buildTransitionReceipts({
	events,
	moves,
	draws,
	previousView,
}) {
	const started = events.some((event) => event.type === "started");
	const handover =
		!started && events.some((event) => event.type === "turnOpened");
	const receivingSeat =
		handover && draws.length ? previousView?.turnSeat : null;
	const deal = moves.filter(
		(move) => move.kind === "deal" || move.kind === "board-deal",
	);
	const receipts = deal.map((move) => move.card);
	return { started, handover, receivingSeat, deal, receipts };
}
export function applyTransitionMotionStart(tablePosition, action, tableScene) {
	const lastCardStep = tablePosition.game === GAME.lastCard && action;
	const playsEffect =
		lastCardStep === ACTION_NEXT &&
		!tablePosition.question &&
		!isQuestionHidden(questionWindow);
	const { moves, cues } = tableScene;
	if (moves.some((move) => move.kind === "gather")) paintTableRebuild(table);
	const draws = moves
		.filter((move) => move.kind === "take")
		.map((move) => move.card);
	const beforeDraw =
		draws.length && tablePosition.rules.game.handSize
			? measureHandsBeforeDraw()
			: null;
	return { lastCardStep, playsEffect, moves, cues, draws, beforeDraw };
}

export function applyQuestionReceipt(
	tablePosition,
	{ question, questionMotion, priorQuestionFocus },
) {
	if (
		question &&
		!playing.table.covers.length &&
		!isQuestionHidden(questionWindow)
	) {
		playing.applyQuestionShown(tablePosition);
		if (questionMotion) {
			clearTablePauseFocus();
			focusStoredQuestionTarget(question.phase, priorQuestionFocus);
		}
	}
}
