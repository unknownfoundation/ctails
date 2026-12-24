// Paint the open board and question, then give focus to the visible controls.
import {
	table,
	pageDocument,
	findElement,
	SOUND_KNOCK,
	end,
} from "../../../board-page.mjs";
import { scrollToPageTop } from "../../../adapters/page-lifecycle.mjs";
import { gameData } from "../../../game-tables.mjs";
import { readTableHeading } from "../adapters/focus-controls.mjs";
import { readSeatId } from "../views/acting-seat.mjs";
import {
	readFlightBounds,
	readTopPileCard,
} from "../adapters/flight-places.mjs";
import {
	paintDrawControl,
	paintPlayingHeading,
	paintQuestionInert,
	isDrawControlShown,
	paintCollectRulesAddress,
	paintHiddenEnding,
} from "../views/playing-table.mjs";
import { isQuestionHidden } from "../views/table-cover.mjs";
import { findPlaySeat, playing } from "./table-opening.mjs";
import {
	isMotionBusy,
	paintDeckArrow,
	readPileMoveOrigin,
	startPileCardFlight,
} from "./table-motion.mjs";
import { applyTableLayout } from "./table-scenery.mjs";
import { paintPlayCover } from "./pause.mjs";
import {
	hideQuestionWindow,
	questionWindow,
	focusStoredQuestionTarget,
	paintPile,
	clearQuestionPhase,
	paintQuestionContents,
	paintQuestionAttribution,
	showQuestionWindow,
} from "./question-window.mjs";
import {
	ANSWERS_ALOUD,
	GAME,
	ACTION_PLAY,
} from "../../../consts/game-vocabulary.mjs";
import { showTableCentre, readTableTurnSeat } from "./seats.mjs";
import { formatGameName } from "../../../adapters/script-words.mjs";
import { paintBoardPanel } from "./deferred-board-views.mjs";
import {
	startLastCardQuestionMotion,
	startLastCardVerdictMotion,
} from "./pile-motion.mjs";
import { soundOn, play } from "../../../adapters/sound-cues.mjs";
import { clearTablePauseFocus, focusPlay, focusQuiet } from "./focus.mjs";
import { paintFlashBoardCount } from "./table-seat-painting.mjs";

export function paintTableEntry(
	tablePosition,
	{ started, previousView, hideSetup },
) {
	if (
		tablePosition.game === GAME.collect &&
		tablePosition.rules.game.fixedListEntries !==
			previousView?.rules?.game.fixedListEntries
	) {
		const count = tablePosition.rules.game.fixedListEntries;
		const selected =
			count === gameData.offers[GAME.collect].defaultListEntries
				? ""
				: `services-${count}`;
		paintCollectRulesAddress(pageDocument, selected);
	}
	if (started) {
		hideSetup(true);
		paintHiddenEnding(end);
		scrollToPageTop();
	}
}

export async function paintOpenPosition(
	tablePosition,
	{
		action,
		moves,
		draws,
		receipts,
		receivingSeat,
		handover,
		lastCardStep,
		drawButton,
	},
	{
		readTableScene,
		readPreviousView,
		paintPlaySeats,
		paintTableOwl,
		paintActingSeat,
	},
) {
	if (readTableScene().questionWindow === "closed")
		hideQuestionWindow(Boolean(tablePosition.covers.length));
	if (!tablePosition.question) clearQuestionPhase();
	const toPile = moves.find((move) => move.to === "pile");
	const origin = toPile && readPileMoveOrigin(toPile);
	paintPlayingHeading({
		page: pageDocument,
		table,
		title: formatGameName(tablePosition.game),
		answers: tablePosition.way === ANSWERS_ALOUD ? ANSWERS_ALOUD : "",
	});
	paintPlaySeats(tablePosition, receivingSeat, [...draws, ...receipts]);
	const actions = readTableScene().controls.map((control) => control.action);
	const canDraw = actions.some(({ type }) => type === "draw");
	showTableCentre(tablePosition, canDraw);
	paintDeckArrow(!isMotionBusy && readTableScene().deckArrow);
	paintDrawControl(drawButton, canDraw);
	if (readTableScene().pileShown) paintPile(tablePosition);
	if (toPile) {
		await startPileCardFlight(tablePosition, toPile, origin);
		if (soundOn) play(SOUND_KNOCK);
	}
	const question = paintBoardPanel(tablePosition, {
		action,
		actions,
		handover,
	});
	paintFlashBoardCount(tablePosition);
	await paintPlayCover(playing.table ?? tablePosition, action);
	if (!receivingSeat) {
		if (!moves.some((move) => move.kind === "gather"))
			paintTableOwl(tablePosition, actions, action);
		paintActingSeat(
			tablePosition,
			readTableTurnSeat(),
			readTableScene().plates[readSeatId(readTableTurnSeat())].gold,
		);
	}
	const actor =
		readTableScene().signals.actor &&
		findPlaySeat(readTableScene().signals.actor);
	applyTableLayout();
	const questionMotion = paintOpenQuestion(
		tablePosition,
		{ question, actor, lastCardStep },
		{ readTableScene, readPreviousView },
	);
	return { question, questionMotion };
}

function paintOpenQuestion(
	tablePosition,
	{ question, actor, lastCardStep },
	{ readTableScene, readPreviousView },
) {
	let questionMotion;
	if (question && readTableScene().questionWindow !== "closed") {
		const landed =
			lastCardStep === ACTION_PLAY
				? readFlightBounds(readTopPileCard(table, findElement))
				: null;
		paintQuestionContents(tablePosition.game, question);
		paintQuestionAttribution(tablePosition, actor);
		showQuestionWindow();
		if (landed) {
			paintQuestionInert(questionWindow, true);
			questionMotion = startLastCardQuestionMotion(landed).finally(() => {
				paintQuestionInert(questionWindow, false);
			});
		}
		if (
			lastCardStep &&
			tablePosition.question.judged &&
			!readPreviousView()?.question?.judged
		)
			questionMotion = startLastCardVerdictMotion();
	}
	return questionMotion;
}

export function paintTransitionFocus(
	tablePosition,
	{ question, questionMotion, priorQuestionFocus, started, drawButton },
) {
	if (question && !isQuestionHidden(questionWindow) && !questionMotion) {
		clearTablePauseFocus();
		focusStoredQuestionTarget(question.phase, priorQuestionFocus);
	}
	if (
		started &&
		isQuestionHidden(questionWindow) &&
		!tablePosition.covers.length
	) {
		if (isDrawControlShown(drawButton)) focusPlay(drawButton);
		else focusQuiet(readTableHeading(pageDocument));
	}
}
