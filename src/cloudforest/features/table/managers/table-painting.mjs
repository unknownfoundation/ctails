// Paint the current play position without losing the transition from its previous view.
import { clearPageInterval } from "../../../adapters/page-lifecycle.mjs";
import { bindPlayPage } from "../adapters/play-page.mjs";
import {
	readDrawControl,
	readFocusedCard,
} from "../adapters/focus-controls.mjs";
import { showFocusedHandCard } from "./focus-effects.mjs";
import { readSeatId } from "../views/acting-seat.mjs";
import { paintSettledHandArrival } from "../views/playing-seat.mjs";
import {
	paintTableRebuild,
	hasPlayingCover,
	paintPlayingSeatCount,
	readPlayingFocus,
	paintOpeningDeal,
	paintPlayingTable,
} from "../views/playing-table.mjs";
import { isQuestionHidden } from "../views/table-cover.mjs";
import {
	playing,
	reviewing,
	applyLostTable,
	playingGame,
	showCardCaptions,
} from "./table-opening.mjs";
import {
	isMotionBusy,
	stopTableMotion,
	applyTableMotionFreeze,
	startTableMotion,
	paintDeckArrow,
	readPileMoveOrigin,
	startPileCardFlight,
	startSlotFlights,
	measureHandsBeforeDraw,
	startOpeningDealMotion,
	startHandoverDelay,
	startPileShuffle,
} from "./table-motion.mjs";
import { applyTableLayout } from "./table-scenery.mjs";
import {
	pageDocument,
	table,
	main,
	address,
	parameterNames,
} from "../../../board-page.mjs";
import { stackedArrangement, gameData } from "../../../game-tables.mjs";
import {
	applyPlayIntent,
	applyVisibilityMove,
	playingClock,
	startPlayClock,
	startAfterRulesOnPageReturn,
} from "./table-session-actions.mjs";
import {
	paintGameCover,
	paintPlayCover,
	startEndedTableDeparture,
} from "./pause.mjs";
import {
	hideQuestionWindow,
	questionWindow,
	focusStoredQuestionTarget,
	questionPhase,
	paintPile,
	questionFocus,
} from "./question-window.mjs";
import {
	COVER_PAUSED,
	GAME,
	ACTION_HIDE,
	ACTION_SLEEP,
	ACTION_WAKE,
	ACTION_RESUME,
	ACTION_CLOCK,
	ACTION_NEXT,
} from "../../../consts/game-vocabulary.mjs";
import { readTableTurnSeat } from "./seats.mjs";
import { buildSceneOf } from "./deferred-board-views.mjs";
import { coverActions } from "../engine/table.mjs";
import { showGameProblem } from "../../../adapters/parts.mjs";
import { startLastCardQuestionFold } from "./pile-motion.mjs";
import { paintTableClock, paintQuestionClock } from "./clock-display.mjs";
import { clearTablePauseFocus } from "./focus.mjs";
import {
	paintSeatCard,
	paintTableSeats,
	showHandCount,
} from "./table-seat-painting.mjs";
import {
	paintOpenPosition,
	paintTransitionFocus,
	paintTableEntry,
} from "./table-open-position.mjs";
let paintTableOwl;
let applyPlayWake;
let applySceneSoundCues;
let focusTableAfterPlay;
let clearTurnLightHold;
let showPlayReport;
let applyTurnLightHold;
let paintActingSeat;
let paintDecks;
let paintDealOwl;
let applySeatLights;
let onTableEvent;
let isSetupReview;
let readCheckpointStore;
let showTabsNotice;
let observeViewportResize;
let hideSetup;
export let tableScene;
export let previousView;
export function bindTablePainting({
	observeViewportResize: observeResize,
	paintTableOwl: paintTableOwlInput,
	applyPlayWake: updatePlayWakeInput,
	applySceneSoundCues: soundSceneInput,
	focusTableAfterPlay: focusTableAfterPlayInput,
	clearTurnLightHold: releaseTurnLightInput,
	showPlayReport: showPlayReportInput,
	applyTurnLightHold: freezeTurnLightInput,
	paintActingSeat: paintActingSeatInput,
	paintDecks: paintDecksInput,
	paintDealOwl: paintDealOwlInput,
	applySeatLights: applySeatLightsInput,
	onTableEvent: playTableEventInput,
	isSetupReview: readSetupReview,
	readCheckpointStore: checkpointStore,
	showTabsNotice: showConflictNotice,
	hideSetup: closeSetup,
}) {
	observeViewportResize = observeResize;
	paintTableOwl = paintTableOwlInput;
	applyPlayWake = updatePlayWakeInput;
	applySceneSoundCues = soundSceneInput;
	focusTableAfterPlay = focusTableAfterPlayInput;
	clearTurnLightHold = releaseTurnLightInput;
	showPlayReport = showPlayReportInput;
	applyTurnLightHold = freezeTurnLightInput;
	paintActingSeat = paintActingSeatInput;
	paintDecks = paintDecksInput;
	paintDealOwl = paintDealOwlInput;
	applySeatLights = applySeatLightsInput;
	onTableEvent = playTableEventInput;
	isSetupReview = readSetupReview;
	readCheckpointStore = checkpointStore;
	showTabsNotice = showConflictNotice;
	hideSetup = closeSetup;
}
export function paintHandArrival(id) {
	const arrival = paintSettledHandArrival(table, id);
	if (arrival) showHandCount(arrival.seat, arrival.count);
}
export function readScene(tablePosition, events, focusedCard = null) {
	return buildSceneOf(tablePosition, events, {
		actions: playing.actions(),
		rule: playingGame,
		variants: gameData.shared.owlVariants,
		captionsShown: showCardCaptions,
		focusedCard,
		previous: previousView,
		boardLines: gameData.owlBoardLines,
	});
}
export async function applyPlayingPosition(tablePosition, events, action) {
	if (
		!tablePosition ||
		events.some((event) => event.type === "newerTableFound")
	)
		return paintPosition(tablePosition, events, action);
	const scene = readScene(tablePosition, events);
	if (isMotionBusy && action === ACTION_CLOCK) return;
	applyTableMotionFreeze(Boolean(tablePosition.covers.length));
	if (isMotionBusy && action && coverActions.includes(action)) {
		tableScene = scene;
		applySceneSoundCues(scene.cues);
		await paintPlayCover(tablePosition, action);
		if (action === ACTION_RESUME && !tablePosition.covers.length) {
			if (isQuestionHidden(questionWindow))
				focusTableAfterPlay(tablePosition, { action });
			else focusStoredQuestionTarget(questionPhase);
		}
		return;
	}
	tableScene = scene;
	if (
		scene.moves.length ||
		(action === ACTION_NEXT && !isQuestionHidden(questionWindow))
	) {
		startTableMotion(
			() => paintPosition(tablePosition, events, action),
			showGameProblem,
			() => {
				paintDeckArrow(tableScene.deckArrow);
				paintLadderFocus(readPlayingFocus(pageDocument));
			},
		);
		return;
	}
	return paintPosition(tablePosition, events, action);
}
export function clearPreviousView() {
	previousView = null;
}
export function applyStoredTableScene(scene) {
	tableScene = scene;
}

export function startTablePainting() {
	observeViewportResize(() => {
		stopTableMotion();
		applyTableLayout();
	});
	// Bring the whole face into the rail even if native focus considers a partial face visible.
	bindPlayPage(pageDocument, {
		onFocusIn(card) {
			showFocusedHandCard(card, stackedArrangement.matches);
			paintLadderFocus(card);
		},
		focusOut: paintLadderFocus,
		freeze: () => applyPlayIntent(ACTION_SLEEP),
		async onResume() {
			await applyPlayIntent(ACTION_WAKE);
			await startAfterRulesOnPageReturn();
		},
		hide: () => applyPlayIntent(ACTION_HIDE),
		show(persisted) {
			if (persisted && playing?.table) applyVisibilityMove();
		},
		async onStorage(key) {
			const position = playing?.table;
			if (reviewing || isSetupReview() || !position || position.endReason)
				return;
			const checkpoints = readCheckpointStore();
			if (
				checkpoints.observes(key) &&
				!(await checkpoints.matches(position)) &&
				playing.table === position
			)
				showConflictCover();
		},
	});
}

function paintLadderFocus(focused) {
	const tablePosition = playing?.table;
	if (
		isMotionBusy ||
		tablePosition?.game !== GAME.ladder ||
		tablePosition.question ||
		tablePosition.covers.length ||
		tablePosition.endReason
	)
		return;
	tableScene = readScene(tablePosition, [], readFocusedCard(focused));
	paintTableOwl(tablePosition, playing.actions(), "focus");
}

function showConflictCover() {
	applyLostTable();
	hideQuestionWindow();
	applyPlayWake();
	clearPageInterval(playingClock);
	paintGameCover(true, COVER_PAUSED);
	showTabsNotice();
}

function paintHandCard(
	tablePosition,
	seat,
	id,
	playable,
	copyNumber,
	existing,
) {
	return paintSeatCard(
		tablePosition,
		{ seat, id, playable, copyNumber, existing },
		tableScene,
	);
}
function paintPlaySeats(tablePosition, receivingSeat, arrivals = []) {
	paintTableSeats(tablePosition, tableScene, {
		receivingSeat,
		arrivals,
		paintCard: paintHandCard,
	});
}
async function paintFinishedTable(
	tablePosition,
	action,
	moves,
	draws,
	beforeDraw,
) {
	const leaving = moves.find((move) => move.to === "pile");
	const origin = leaving && readPileMoveOrigin(leaving);
	if (tableScene.pileShown) paintPile(tablePosition);
	hideQuestionWindow();
	clearPageInterval(playingClock);
	applyPlayWake();
	paintPlayingSeatCount(main, table, tablePosition.seats.length);
	paintPlaySeats(tablePosition, null, draws);
	if (leaving) await startPileCardFlight(tablePosition, leaving, origin);
	if (draws.length)
		await startSlotFlights(draws, "take", beforeDraw, paintHandArrival);
	clearTurnLightHold();
	if (hasPlayingCover(table)) paintGameCover(false);
	return showPlayReport(
		tablePosition,
		!reviewing || !!action || address.get(parameterNames.ceremony) === "1",
	);
}

async function paintPosition(tablePosition, events, action) {
	if (events.some((event) => event.type === "newerTableFound")) {
		showConflictCover();
		return;
	}
	if (!tablePosition) return;
	const { lastCardStep, playsEffect, moves, cues, draws, beforeDraw } =
		applyTransitionMotionStart(tablePosition, action);
	if (lastCardStep === "play" || playsEffect) applyTurnLightHold();
	if (playsEffect) await startLastCardQuestionFold();
	if (tablePosition.report) {
		return paintFinishedTable(tablePosition, action, moves, draws, beforeDraw);
	}
	const abandoned = events.find((event) => event.type === "abandoned");
	if (abandoned) {
		clearPageInterval(playingClock);
		applyPlayWake();
		startEndedTableDeparture();
		return;
	}
	paintPlayingTable(
		main,
		table,
		tablePosition.game,
		Boolean(tablePosition.rules.game.handSize),
		tablePosition.seats.length,
	);
	const { started, handover, receivingSeat, deal, receipts } =
		buildTransitionReceipts(events, moves, draws);
	if (receipts.length) paintOpeningDeal(table);
	paintTableEntry(tablePosition, { started, previousView, hideSetup });
	const drawButton = readDrawControl(pageDocument);
	const clockOnly =
		action === ACTION_CLOCK && previousView?.phase === tablePosition.phase;
	let question, questionMotion;
	const priorQuestionFocus = questionFocus;
	if (!clockOnly)
		({ question, questionMotion } = await paintOpenPosition(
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
				readTableScene: () => tableScene,
				readPreviousView: () => previousView,
				paintPlaySeats,
				paintTableOwl,
				paintActingSeat,
			},
		));

	paintTableClock(tablePosition);
	paintDecks(tablePosition);
	paintQuestionClock(tablePosition, events);
	paintTransitionFocus(tablePosition, {
		question,
		questionMotion,
		priorQuestionFocus,
		started,
		drawButton,
	});
	if (
		receipts.length ||
		draws.length ||
		receivingSeat ||
		moves.some((move) => move.kind === "gather")
	)
		await paintTransitionFlights(tablePosition, {
			receipts,
			deal,
			started,
			draws,
			beforeDraw,
			receivingSeat,
			action,
			moves,
		});
	if (!receipts.length && playsEffect) {
		clearTurnLightHold();
		applySeatLights();
	}
	applySceneSoundCues(cues);
	for (const event of events) onTableEvent(event, tablePosition, action);
	if (!clockOnly && !tablePosition.covers.length)
		focusTableAfterPlay(tablePosition, {
			action,
			handover: handover && isQuestionHidden(questionWindow),
		});
	if (isSetupReview() && action && !playingClock) startPlayClock();
	await questionMotion;
	applyQuestionReceipt(tablePosition, {
		question,
		questionMotion,
		priorQuestionFocus,
	});
	previousView = tablePosition;
}

async function paintTransitionFlights(
	tablePosition,
	{ receipts, deal, started, draws, beforeDraw, receivingSeat, action, moves },
) {
	if (receipts.length) {
		paintDealOwl(tablePosition);
		await startOpeningDealMotion(deal, { started });
		paintTableOwl(tablePosition, playing.actions(), "deal");
		applySeatLights();
	} else {
		if (draws.length)
			await startSlotFlights(draws, "take", beforeDraw, paintHandArrival);
		if (receivingSeat) {
			await startHandoverDelay();
			paintPlaySeats(tablePosition);
			paintActingSeat(
				tablePosition,
				readTableTurnSeat(),
				tableScene.plates[readSeatId(readTableTurnSeat())].gold,
			);
			paintTableOwl(tablePosition, playing.actions(), action);
		}
		const gathered = moves.find((move) => move.kind === "gather");
		if (gathered) {
			paintTableOwl(tablePosition, playing.actions(), action);
			await startPileShuffle({ cards: gathered.card, position: tablePosition });
			tableScene = readScene(playing.table, []);
			paintTableOwl(playing.table, playing.actions(), action);
		}
	}
}

function buildTransitionReceipts(events, moves, draws) {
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
function applyTransitionMotionStart(tablePosition, action) {
	const lastCardStep = tablePosition.game === GAME.lastCard && action;
	const playsEffect =
		lastCardStep === "next" &&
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

function applyQuestionReceipt(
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
