// Paint the current play position without losing the transition from its previous view.
import { readTableCover } from "../adapters/table-elements.mjs";

import {
	address,
	main,
	pageDocument,
	parameterNames,
	table,
} from "../../../adapters/board-page.mjs";
import { gameData } from "../../../adapters/game-tables.mjs";
import { showGameProblem } from "../../../adapters/notices.mjs";
import {
	ACTION_CLOCK,
	ACTION_HIDE,
	ACTION_NEXT,
	ACTION_PLAY,
	ACTION_RESUME,
	ACTION_SLEEP,
	ACTION_WAKE,
	COVER_ACTIONS,
	COVER_PAUSED,
	EVENT_ABANDONED,
	EVENT_NEWER_TABLE_FOUND,
	GAME,
} from "../../../consts/game-vocabulary.mjs";
import { paintTableSeatCount } from "../../../shared/page-screen.mjs";
import {
	readDrawControl,
	readFocusedHandCard,
	readPlayingFocus,
} from "../adapters/focus-controls.mjs";
import { scrollFocusedHandCard } from "../adapters/focus-effects.mjs";
import { bindPlayPage } from "../adapters/play-page.mjs";
import {
	MOVE_GATHER,
	MOVE_TAKE,
	PRESENTATION_FOCUS,
} from "../consts/table-vocabulary.mjs";
import { isMoveToPile } from "../engine/table-scene.mjs";
import {
	paintOpeningDeal,
	paintPlayingTable,
} from "../views/playing-table.mjs";
import { isQuestionHidden } from "../views/table-cover.mjs";
import { applyQuestionClock, applyTableClock } from "./clock-display.mjs";
import { buildSceneOf } from "./deferred-board-views.mjs";
import { buildSceneCues } from "./scene-sound.mjs";
import {
	applyGameCover,
	applyPlayCover,
	startEndedTableDeparture,
} from "./pause.mjs";
import { startLastCardQuestionFold } from "./pile-motion.mjs";
import {
	applyPile,
	applyStoredQuestionFocus,
	hideQuestionWindow,
	questionFocus,
	questionPhase,
	questionWindow,
} from "./question-window.mjs";
import { isHandArrangementStacked } from "./seats.mjs";
import {
	applyDeckArrow,
	applyTableMotionFreeze,
	isMotionBusy,
	readPileMoveOrigin,
	startHandoverDelay,
	startOpeningDealMotion,
	startPileCardFlight,
	startPileShuffle,
	startSlotFlights,
	startTableMotion,
	stopTableMotion,
} from "./table-motion.mjs";
import {
	applyOpenPosition,
	applyTableEntry,
	applyTransitionFocus,
} from "./table-open-position.mjs";
import {
	applyLostTable,
	isReviewing,
	playing,
	playingGame,
	shouldShowCardCaptions,
} from "./table-opening.mjs";
import {
	applyTableHandArrangement,
	applyTableLayout,
} from "./table-scenery.mjs";
import {
	applyHandArrival,
	applyTableSeats,
	buildSeatCardPresentation,
} from "./table-seat-painting.mjs";
import {
	applyPlayIntent,
	applyVisibilityMove,
	playingClock,
	startAfterRulesOnPageReturn,
	startPlayClock,
	stopPlayClock,
} from "./table-session-actions.mjs";
import {
	applyQuestionReceipt,
	applyTransitionMotionStart,
	buildTransitionReceipts,
} from "./table-transition-receipts.mjs";

let applyTableOwl;

let applyPlayWake;

let applySceneSoundCues;

let applyAfterPlayFocus;

let clearTurnLightHold;

let showPlayReport;

let applyTurnLightHold;

let applyActingSeat;

let applyDecks;

let applyDealOwl;

let applySeatLights;

let onTableEvent;

let isSetupReview;

let readCheckpointStore;

let showTabsNotice;

let observeViewportResize;

let hideSetup;

export let tableScene;

export let previousView;

const showConflictCover = () => {
	applyLostTable();
	hideQuestionWindow();
	applyPlayWake();
	stopPlayClock();
	applyGameCover(true, COVER_PAUSED);
	showTabsNotice();
};

const applyPlaySeats = (tablePosition, receivingSeat, arrivals = []) => {
	applyTableSeats(tablePosition, tableScene, {
		receivingSeat,
		arrivals,
		paintCard: (card) => buildSeatCardPresentation(card, tableScene),
	});
};

const applyFinishedTable = async ({
	tablePosition,
	action,
	moves,
	draws,
	beforeDraw,
}) => {
	const leaving = moves.find(isMoveToPile);
	const origin = leaving && readPileMoveOrigin(leaving);
	if (tableScene.pileShown) applyPile(tablePosition);
	hideQuestionWindow();
	stopPlayClock();
	applyPlayWake();
	paintTableSeatCount(main, table, tablePosition.seats.length);
	applyPlaySeats(tablePosition, null, draws);
	if (leaving) await startPileCardFlight(tablePosition, leaving, origin);
	if (draws.length)
		await startSlotFlights({
			ids: draws,
			kind: MOVE_TAKE,
			beforeDraw,
			onArrival: applyHandArrival,
		});
	clearTurnLightHold();
	if (readTableCover(table)) applyGameCover(false);
	return showPlayReport(
		tablePosition,
		!isReviewing ||
			Boolean(action) ||
			address.get(parameterNames.ceremony) === "1",
	);
};

export const bindTablePainting = ({
	observeViewportResize: observeViewportResizeInput,
	applyTableOwl: applyTableOwlInput,
	applyPlayWake: applyPlayWakeInput,
	applySceneSoundCues: applySceneSoundCuesInput,
	applyAfterPlayFocus: applyAfterPlayFocusInput,
	clearTurnLightHold: clearTurnLightHoldInput,
	showPlayReport: showPlayReportInput,
	applyTurnLightHold: applyTurnLightHoldInput,
	applyActingSeat: applyActingSeatInput,
	applyDecks: applyDecksInput,
	applyDealOwl: applyDealOwlInput,
	applySeatLights: applySeatLightsInput,
	onTableEvent: onTableEventInput,
	isSetupReview: isSetupReviewInput,
	readCheckpointStore: readCheckpointStoreInput,
	showTabsNotice: showTabsNoticeInput,
	hideSetup: hideSetupInput,
}) => {
	observeViewportResize = observeViewportResizeInput;
	applyTableOwl = applyTableOwlInput;
	applyPlayWake = applyPlayWakeInput;
	applySceneSoundCues = applySceneSoundCuesInput;
	applyAfterPlayFocus = applyAfterPlayFocusInput;
	clearTurnLightHold = clearTurnLightHoldInput;
	showPlayReport = showPlayReportInput;
	applyTurnLightHold = applyTurnLightHoldInput;
	applyActingSeat = applyActingSeatInput;
	applyDecks = applyDecksInput;
	applyDealOwl = applyDealOwlInput;
	applySeatLights = applySeatLightsInput;
	onTableEvent = onTableEventInput;
	isSetupReview = isSetupReviewInput;
	readCheckpointStore = readCheckpointStoreInput;
	showTabsNotice = showTabsNoticeInput;
	hideSetup = hideSetupInput;
};

export const readScene = (tablePosition, events, focusedCard = null) => {
	return {
		...buildSceneOf(tablePosition, events, {
			actions: playing.actions(),
			rule: playingGame,
			variants: gameData.shared.owlVariants,
			shouldShowCardCaptions,
			focusedCard,
			boardLines: gameData.owlBoardLines,
		}),
		cues: buildSceneCues(tablePosition, events, previousView),
	};
};

const applyLadderFocus = (focused) => {
	const tablePosition = playing?.table;
	if (
		isMotionBusy ||
		tablePosition?.game !== GAME.ladder ||
		tablePosition.question ||
		tablePosition.covers.length ||
		tablePosition.endReason
	)
		return;
	tableScene = readScene(tablePosition, [], readFocusedHandCard(focused));
	applyTableOwl(tablePosition, playing.actions(), PRESENTATION_FOCUS);
};

const startTransitionFlights = async (
	tablePosition,
	{ receipts, deal, started, draws, beforeDraw, receivingSeat, action, moves },
) => {
	if (receipts.length) {
		applyDealOwl(tablePosition);
		await startOpeningDealMotion(deal, { started });
		applyTableOwl(tablePosition, playing.actions(), "deal");
		applySeatLights();
	} else {
		if (draws.length)
			await startSlotFlights({
				ids: draws,
				kind: MOVE_TAKE,
				beforeDraw,
				onArrival: applyHandArrival,
			});
		if (receivingSeat) {
			await startHandoverDelay();
			applyPlaySeats(tablePosition);
			applyActingSeat(tablePosition, tableScene.signals);
			applyTableOwl(tablePosition, playing.actions(), action);
		}
		const gathered = moves.find((move) => move.kind === MOVE_GATHER);
		if (gathered) {
			applyTableOwl(tablePosition, playing.actions(), action);
			await startPileShuffle({ cards: gathered.card, position: tablePosition });
			tableScene = readScene(playing.table, []);
			applyTableOwl(playing.table, playing.actions(), action);
		}
	}
};

const applyTablePosition = async (tablePosition, events, action) => {
	if (events.some((event) => event.type === EVENT_NEWER_TABLE_FOUND)) {
		showConflictCover();
		return;
	}
	if (!tablePosition) return;
	const { lastCardStep, playsEffect, moves, cues, draws, beforeDraw } =
		applyTransitionMotionStart(tablePosition, action, tableScene);
	if (lastCardStep === ACTION_PLAY || playsEffect) applyTurnLightHold();
	if (playsEffect) await startLastCardQuestionFold();
	if (tablePosition.report) {
		return applyFinishedTable({
			tablePosition,
			action,
			moves,
			draws,
			beforeDraw,
		});
	}
	const abandoned = events.find((event) => event.type === EVENT_ABANDONED);
	if (abandoned) {
		stopPlayClock();
		applyPlayWake();
		startEndedTableDeparture();
		return;
	}
	paintPlayingTable({
		main,
		table,
		game: tablePosition.game,
		hasHand: Boolean(tablePosition.rules.game.handSize),
		seatCount: tablePosition.seats.length,
	});
	const { started, handover, receivingSeat, deal, receipts } =
		buildTransitionReceipts({ events, moves, draws, previousView });
	if (receipts.length) paintOpeningDeal(table);
	applyTableEntry(tablePosition, { started, previousView, hideSetup });
	const drawButton = readDrawControl(pageDocument);
	const clockOnly =
		action === ACTION_CLOCK && previousView?.phase === tablePosition.phase;
	let question, questionMotion;
	const priorQuestionFocus = questionFocus;
	if (!clockOnly)
		({ question, questionMotion } = await applyOpenPosition(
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
				applyPlaySeats,
				applyTableOwl,
				applyActingSeat,
			},
		));

	applyTableClock(tablePosition);
	applyDecks(tablePosition);
	applyQuestionClock(tablePosition, events);
	applyTransitionFocus(tablePosition, {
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
		moves.some((move) => move.kind === MOVE_GATHER)
	)
		await startTransitionFlights(tablePosition, {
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
	if (!(clockOnly || tablePosition.covers.length))
		applyAfterPlayFocus(tablePosition, {
			action,
			handover: handover && isQuestionHidden(questionWindow),
		});
	if (isSetupReview() && action && !playingClock) startPlayClock();
	await questionMotion;
	applyQuestionReceipt(
		tablePosition,
		{
			question,
			questionMotion,
			priorQuestionFocus,
		},
		playing,
	);
	previousView = tablePosition;
};

export const applyPlayingPosition = async (tablePosition, events, action) => {
	if (
		!tablePosition ||
		events.some((event) => event.type === EVENT_NEWER_TABLE_FOUND)
	)
		return applyTablePosition(tablePosition, events, action);
	if (previousView?.tableId !== tablePosition.tableId)
		applyTableHandArrangement(tablePosition);
	const scene = readScene(tablePosition, events);
	if (isMotionBusy && action === ACTION_CLOCK) return;
	applyTableMotionFreeze(Boolean(tablePosition.covers.length));
	if (isMotionBusy && action && COVER_ACTIONS.includes(action)) {
		tableScene = scene;
		applySceneSoundCues(scene.cues);
		await applyPlayCover(tablePosition, action);
		if (action === ACTION_RESUME && !tablePosition.covers.length) {
			if (isQuestionHidden(questionWindow))
				applyAfterPlayFocus(tablePosition, { action });
			else applyStoredQuestionFocus(questionPhase);
		}
		return;
	}
	tableScene = scene;
	if (
		scene.moves.length ||
		(action === ACTION_NEXT && !isQuestionHidden(questionWindow))
	) {
		startTableMotion(
			() => applyTablePosition(tablePosition, events, action),
			showGameProblem,
			() => {
				applyDeckArrow(tableScene.deckArrow);
				applyLadderFocus(readPlayingFocus(pageDocument));
			},
		);
		return;
	}
	return applyTablePosition(tablePosition, events, action);
};

export const clearPreviousView = () => {
	previousView = null;
};

export const applyStoredTableScene = (scene) => {
	tableScene = scene;
};

export const startTablePainting = () => {
	observeViewportResize(() => {
		stopTableMotion();
		applyTableLayout(playing?.table);
	});
	// Bring the whole face into the rail even if native focus considers a partial face visible.
	bindPlayPage(pageDocument, {
		onProblem: showGameProblem,
		onFocusIn(card) {
			scrollFocusedHandCard(card, isHandArrangementStacked);
			applyLadderFocus(card);
		},
		focusOut: applyLadderFocus,
		freeze: () => applyPlayIntent(ACTION_SLEEP),
		async onResume() {
			await applyPlayIntent(ACTION_WAKE);
			await startAfterRulesOnPageReturn();
		},
		hide: () => applyPlayIntent(ACTION_HIDE),
		show(persisted) {
			if (persisted && playing?.table)
				return applyVisibilityMove().catch(showGameProblem);
		},
		async onStorage(key) {
			const position = playing?.table;
			if (isReviewing || isSetupReview() || !position || position.endReason)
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
};
