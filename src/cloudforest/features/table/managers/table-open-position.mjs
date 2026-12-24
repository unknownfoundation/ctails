// Paint the open board and question, then give focus to the visible controls.

import {
	end,
	findElement,
	pageDocument,
	table,
} from "../../../adapters/board-page.mjs";
import { gameData } from "../../../adapters/game-tables.mjs";
import { scrollToPageTop } from "../../../adapters/page-lifecycle.mjs";
import { writeSoundCue } from "../../../adapters/sound-cues.mjs";
import {
	ACTION_DRAW,
	ACTION_PLAY,
	ANSWER_MODE_ALOUD,
	GAME,
	SOUND_KNOCK,
} from "../../../consts/game-vocabulary.mjs";
import { formatCollectServicesFragment } from "../../../shared/format-collect-services-fragment.mjs";
import { formatGameName } from "../../../shared/script-word-book.mjs";
import {
	readFlightBounds,
	readTopPileCard,
} from "../adapters/flight-places.mjs";
import { readTableHeading } from "../adapters/focus-controls.mjs";
import { MOVE_GATHER, QUESTION_CLOSED } from "../consts/table-vocabulary.mjs";
import { isMoveToPile } from "../engine/table-scene.mjs";
import {
	isDrawControlShown,
	paintCollectRulesAddress,
	paintDrawControl,
	paintHiddenEnding,
	paintPlayingHeading,
	paintQuestionInert,
} from "../views/playing-table.mjs";
import { isQuestionHidden } from "../views/table-cover.mjs";
import { applyBoardPanel } from "./deferred-board-views.mjs";
import { applyPlayCover } from "./pause.mjs";
import {
	startLastCardQuestionMotion,
	startLastCardVerdictMotion,
} from "./pile-motion.mjs";
import {
	applyPile,
	applyQuestionAttribution,
	applyQuestionContents,
	applyStoredQuestionFocus,
	clearQuestionPhase,
	hideQuestionWindow,
	questionWindow,
	showQuestionWindow,
} from "./question-window.mjs";
import { showTableCentre } from "./seats.mjs";
import {
	applyPlayFocus,
	applyQuietFocus,
	clearTablePauseFocus,
} from "./table-focus.mjs";
import {
	applyDeckArrow,
	isMotionBusy,
	readPileMoveOrigin,
	startPileCardFlight,
} from "./table-motion.mjs";
import { findPlaySeat, playing } from "./table-opening.mjs";
import { applyTableLayout } from "./table-scenery.mjs";
import { applyFlashBoardCount } from "./table-seat-painting.mjs";

const applyOpenQuestion = (
	tablePosition,
	{ question, actor, lastCardStep },
	{ readTableScene, readPreviousView },
) => {
	let questionMotion;
	if (question && readTableScene().questionWindow !== QUESTION_CLOSED) {
		const landed =
			lastCardStep === ACTION_PLAY
				? readFlightBounds(readTopPileCard(table, findElement))
				: null;
		applyQuestionContents(tablePosition.game, question);
		applyQuestionAttribution(tablePosition, actor);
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
};

export const applyTableEntry = (
	tablePosition,
	{ started, previousView, hideSetup },
) => {
	if (
		tablePosition.game === GAME.collect &&
		tablePosition.rules.game.fixedListEntries !==
			previousView?.rules?.game.fixedListEntries
	) {
		const count = tablePosition.rules.game.fixedListEntries;
		const selected = formatCollectServicesFragment(
			count,
			gameData.offers[GAME.collect].defaultListEntries,
		);
		paintCollectRulesAddress(pageDocument, selected);
	}
	if (started) {
		hideSetup(true);
		paintHiddenEnding(end);
		scrollToPageTop();
	}
};

export const applyOpenPosition = async (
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
		applyPlaySeats,
		applyTableOwl,
		applyActingSeat,
	},
) => {
	if (readTableScene().questionWindow === QUESTION_CLOSED)
		hideQuestionWindow(Boolean(tablePosition.covers.length));
	if (!tablePosition.question) clearQuestionPhase();
	const toPile = moves.find(isMoveToPile);
	const origin = toPile && readPileMoveOrigin(toPile);
	paintPlayingHeading({
		page: pageDocument,
		table,
		title: formatGameName(tablePosition.game),
		answerMode:
			tablePosition.way === ANSWER_MODE_ALOUD ? ANSWER_MODE_ALOUD : "",
	});
	applyPlaySeats(tablePosition, receivingSeat, [...draws, ...receipts]);
	const actions = readTableScene().controls.map((control) => control.action);
	const canDraw = actions.some(({ type }) => type === ACTION_DRAW);
	showTableCentre(tablePosition);
	applyDeckArrow(!isMotionBusy && readTableScene().deckArrow);
	paintDrawControl(drawButton, canDraw);
	if (readTableScene().pileShown) applyPile(tablePosition);
	if (toPile) {
		await startPileCardFlight(tablePosition, toPile, origin);
		writeSoundCue(SOUND_KNOCK);
	}
	const question = applyBoardPanel(tablePosition, {
		action,
		actions,
		handover,
	});
	applyFlashBoardCount(tablePosition);
	await applyPlayCover(playing.table ?? tablePosition, action);
	if (!receivingSeat) {
		if (!moves.some((move) => move.kind === MOVE_GATHER))
			applyTableOwl(tablePosition, actions, action);
		applyActingSeat(tablePosition, readTableScene().signals);
	}
	const actor =
		readTableScene().signals.actor &&
		findPlaySeat(readTableScene().signals.actor);
	applyTableLayout(playing?.table);
	const questionMotion = applyOpenQuestion(
		tablePosition,
		{ question, actor, lastCardStep },
		{ readTableScene, readPreviousView },
	);
	return { question, questionMotion };
};

export const applyTransitionFocus = (
	tablePosition,
	{ question, questionMotion, priorQuestionFocus, started, drawButton },
) => {
	if (question && !isQuestionHidden(questionWindow) && !questionMotion) {
		clearTablePauseFocus();
		applyStoredQuestionFocus(question.phase, priorQuestionFocus);
	}
	if (
		started &&
		isQuestionHidden(questionWindow) &&
		!tablePosition.covers.length
	) {
		if (isDrawControlShown(drawButton)) applyPlayFocus(drawButton);
		else applyQuietFocus(readTableHeading(pageDocument));
	}
};
