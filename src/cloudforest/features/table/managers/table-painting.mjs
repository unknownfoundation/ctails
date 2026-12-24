// A card already in the hand keeps its element, so a change of mode (a fan, then open) is one transition of that element's place.
import { readBoardViews } from "../adapters/board-script.mjs";
import { formatSuitWord } from "../../../shared/suit-words.mjs";
import {
	clearPageInterval,
	scrollToPageTop,
} from "../../../adapters/page-lifecycle.mjs";
import { bindPlayPage } from "../adapters/play-page.mjs";
import {
	readDrawControl,
	readFocusedCard,
	readTableHeading,
} from "../adapters/focus-controls.mjs";
import { showFocusedHandCard } from "./focus-effects.mjs";
import { readSeatId } from "../views/acting-seat.mjs";
import {
	readFlightBounds,
	readTopPileCard,
} from "../adapters/flight-places.mjs";
import { paintCardMarkup } from "../views/question-panel.mjs";
import {
	paintRungProgress,
	paintPlayableCard,
	paintAnswerCounts,
	paintCollectAim,
	paintHandAccess,
	paintHandCardAction,
	paintHandCount,
	paintSeatHand,
	paintSeatIdentity,
	paintSeatPlace,
	buildHandCard,
	readRungBar,
	readSeatScore,
	paintSettledHandArrival,
} from "../views/playing-seat.mjs";
import {
	paintTableRebuild,
	hasPlayingCover,
	paintHiddenEnding,
	isDrawControlShown,
	isPlayingQuestionHidden,
	paintCollectRulesAddress,
	paintDrawControl,
	paintFlashCount,
	paintPlayingHeading,
	paintPlayingSeatCount,
	paintQuestionInert,
	readPlayingFocus,
	paintOpeningDeal,
	paintPlayingTable,
} from "../views/playing-table.mjs";
import {
	playing,
	reviewing,
	applyLostTable,
	playingCards,
	collectServices,
	findPlaySeat,
	playingGame,
	showCardCaptions,
} from "./table-opening.mjs";
import {
	motionBusy,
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
	findElement,
	table,
	selectElements,
	main,
	address,
	parameterNames,
	end,
	SOUND_KNOCK,
} from "../../../board-page.mjs";
import { narrow, gameData } from "../../../game-tables.mjs";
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
	paintPhysicalCard,
	paintTableCard,
	readCardCopyNumbers,
	questionWindow,
	focusStoredQuestionTarget,
	questionPhase,
	paintPile,
	questionFocus,
	clearQuestionPhase,
	paintQuestionContents,
	paintQuestionAttribution,
	showQuestionWindow,
} from "./question-window.mjs";
import {
	COVER_PAUSED,
	ANSWERS_ALOUD,
	GAME,
} from "../../../consts/game-vocabulary.mjs";
import {
	formatPlaceLabel,
	applyHandPositions,
	paintSeatName,
	paintPortraitNames,
	paintScoreLine,
	showTableCentre,
	readMovingSeat,
} from "./seats.mjs";
import { calculateLaidTiltShare } from "../engine/layout/laid-tilt.mjs";
import { formatWord, formatGameName } from "../../../adapters/script-words.mjs";
import { formatHtmlText } from "../../../../shared/markup/escape.mjs";
import { formatCardName } from "./card-names.mjs";
import {
	buildBoardNames,
	buildSceneOf,
	paintBoardPanel,
} from "./deferred-board-views.mjs";
import { coverActions } from "../engine/table.mjs";
import { showGameProblem } from "../../../adapters/parts.mjs";
import {
	startLastCardQuestionFold,
	startLastCardQuestionMotion,
	startLastCardVerdictMotion,
} from "./pile-motion.mjs";
import { soundOn, play } from "../../../adapters/sound-cues.mjs";
import { paintTableClock, paintQuestionClock } from "./clock-display.mjs";
import { clearTablePauseFocus, focusPlay, focusQuiet } from "./focus.mjs";
let paintTableOwl;
let applyPlayWake;
let playSceneSounds;
let focusTableAfterPlay;
let clearTurnLightHold;
let showPlayReport;
let applyTurnLightHold;
let paintActingSeat;
let paintDecks;
let paintDealOwl;
let light;
let onTableEvent;
let isSetupReview;
let readCheckpointStore;
let showTabsNotice;
let observeViewportResize;
let hideSetup;
export function bindTablePainting({
	observeViewportResize: observeResize,
	paintTableOwl: paintTableOwlInput,
	applyPlayWake: updatePlayWakeInput,
	playSceneSounds: soundSceneInput,
	focusTableAfterPlay: focusTableAfterPlayInput,
	clearTurnLightHold: releaseTurnLightInput,
	showPlayReport: showPlayReportInput,
	applyTurnLightHold: freezeTurnLightInput,
	paintActingSeat: paintActingSeatInput,
	paintDecks: paintDecksInput,
	paintDealOwl: paintDealOwlInput,
	light: lightInput,
	onTableEvent: playTableEventInput,
	isSetupReview: readSetupReview,
	readCheckpointStore: checkpointStore,
	showTabsNotice: showConflictNotice,
	hideSetup: closeSetup,
}) {
	observeViewportResize = observeResize;
	paintTableOwl = paintTableOwlInput;
	applyPlayWake = updatePlayWakeInput;
	playSceneSounds = soundSceneInput;
	focusTableAfterPlay = focusTableAfterPlayInput;
	clearTurnLightHold = releaseTurnLightInput;
	showPlayReport = showPlayReportInput;
	applyTurnLightHold = freezeTurnLightInput;
	paintActingSeat = paintActingSeatInput;
	paintDecks = paintDecksInput;
	paintDealOwl = paintDealOwlInput;
	light = lightInput;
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
export async function paintPlaying(tablePosition, events, action) {
	if (
		!tablePosition ||
		events.some((event) => event.type === "newerTableFound")
	)
		return paintPosition(tablePosition, events, action);
	const scene = readScene(tablePosition, events);
	if (motionBusy && action === "clock") return;
	applyTableMotionFreeze(Boolean(tablePosition.covers.length));
	if (motionBusy && action && coverActions.includes(action)) {
		tableScene = scene;
		playSceneSounds(scene.cues);
		await paintPlayCover(tablePosition, action);
		if (action === "resume" && !tablePosition.covers.length) {
			if (isPlayingQuestionHidden(questionWindow))
				focusTableAfterPlay(tablePosition, { action });
			else focusStoredQuestionTarget(questionPhase);
		}
		return;
	}
	tableScene = scene;
	if (
		scene.moves.length ||
		(action === "next" && !isPlayingQuestionHidden(questionWindow))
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
export let tableScene;
export let previousView;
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
		focusIn(card) {
			showFocusedHandCard(card, narrow.matches);
			paintLadderFocus(card);
		},
		focusOut: paintLadderFocus,
		freeze: () => applyPlayIntent("sleep"),
		async onResume() {
			await applyPlayIntent("wake");
			await startAfterRulesOnPageReturn();
		},
		hide: () => applyPlayIntent("hide"),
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
		motionBusy ||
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

function formatPlayPlace(row, rows) {
	return formatPlaceLabel(
		row.place,
		rows.filter((candidate) => candidate.place === row.place).length > 1,
	);
}

function buildPlayScore(tablePosition, row) {
	if (tablePosition.game === GAME.lastCard)
		return { rightAnswers: row.rightAnswers };
	// On Ladder the plate names the top rung beside the reached one, so the rung bar needs no figure of its own.
	const PLATE_RUNG_FIELD = "rungOf";
	const PLATE_POINTS_FIELD = "points";
	const field =
		tablePosition.game === GAME.ladder
			? PLATE_RUNG_FIELD
			: tablePosition.game === GAME.collect
				? tablePosition.game
				: PLATE_POINTS_FIELD;
	return { [field]: row.keys[0] };
}

function paintRungBar(bar, rank, target) {
	paintRungProgress(bar, rank.rung !== undefined, rank.share * target, target);
}

function paintHandCard(
	tablePosition,
	seat,
	id,
	playable,
	copyNumber,
	existing,
) {
	const tilt = calculateLaidTiltShare(id);
	const listItem = buildHandCard(pageDocument, existing, id, tilt);
	const card = tablePosition.cardPlaces
		? tablePosition.cardPlaces[id]
		: playingCards.get(id);
	if (
		tablePosition.game === GAME.lastCard ||
		tablePosition.game === GAME.ladder
	)
		paintPhysicalCard(listItem, card, tablePosition, copyNumber);
	else if (tablePosition.game === GAME.collect)
		paintCardMarkup(
			listItem,
			readBoardViews().renderCollectFace(card, {
				service: collectServices.get(card.service),
				formatWord,
				formatSuitWord,
				escape: formatHtmlText,
			}),
		);
	else paintTableCard(listItem, card);
	const action = playable.get(id);
	if (
		action ||
		(seat === tablePosition.turnSeat && tablePosition.game !== GAME.collect)
	) {
		paintHandCardAction(
			pageDocument,
			listItem,
			findElement,
			action,
			formatCardName,
		);
		if (tableScene.lit.includes(id)) paintPlayableCard(listItem, findElement);
	}
	return listItem;
}
function showHandCount(seat, count) {
	paintHandCount(
		seat,
		findElement,
		formatWord("deck.slotCount", { count }, count),
	);
}

function buildHandSeats(tablePosition, receivingSeat) {
	const copies =
		tablePosition.cardPlaces && tablePosition.game !== GAME.collect
			? readCardCopyNumbers(tablePosition)
			: null;
	const inTurn = receivingSeat ?? tableScene.signals.inTurn;
	const ranks = tableScene.standings;
	const playerNames = buildBoardNames(tablePosition);
	const playable = new Map(
		tableScene.controls
			.map((control) => control.action)
			.filter((action) => ["play", "choose", "remove"].includes(action.type))
			.map((action) => [action.id, action]),
	);
	const hasPlaces = ranks.some((row) => row.place !== ranks[0].place);
	return { copies, inTurn, ranks, playerNames, playable, hasPlaces };
}

function paintPlaySeats(tablePosition, receivingSeat, arrivals = []) {
	applyHandPositions(tablePosition, narrow.matches, receivingSeat);
	const { copies, inTurn, ranks, playerNames, playable, hasPlaces } =
		buildHandSeats(tablePosition, receivingSeat);
	for (const row of tablePosition.seats) {
		const element = findPlaySeat(row.id);
		const names = [playerNames[row.id]];
		paintSeatIdentity(
			element,
			selectElements,
			names,
			row.animals,
			paintSeatName,
			{
				turn: inTurn === row.id,
				asked:
					tablePosition.question?.seats.length === 1 &&
					tablePosition.question.seats.includes(row.id),
			},
		);
		paintPortraitNames(element, row.animals);
		const rank = tableScene.plates[row.id];
		paintSeatPlace(element, findElement, {
			hidden: !hasPlaces || tablePosition.game === GAME.ladder,
			label: formatPlayPlace(rank, ranks),
			place: rank.place,
			first: rank.place === tablePosition.rules.shared.firstPlace,
		});
		const score = readSeatScore(element, findElement);
		paintScoreLine(score, buildPlayScore(tablePosition, rank), {
			target: String(tablePosition.height),
		});
		const { rightAnswers: right, missedAnswers: missed } = rank;
		const shown = formatWord(
			tablePosition.game === GAME.lastCard
				? "seat.lastCardAnswerCounts"
				: "seat.answerCounts",
			{ right, missed },
		);
		paintAnswerCounts(element, findElement, {
			shown,
			spoken: formatWord("seat.answerCountsSpoken", { right, missed }),
			right,
			missed,
		});
		const ids = tablePosition.zones["hand:" + row.id] ?? [];
		const hand = paintSeatHand(element, findElement, selectElements, {
			ids,
			hidden: !tablePosition.rules.game.handSize || !ids.length,
			renderCard: (id, existing) => ({
				row: paintHandCard(
					tablePosition,
					row.id,
					id,
					playable,
					copies?.get(id),
					existing,
				),
				arriving: arrivals.includes(id),
			}),
		});
		showHandCount(element, ids.filter((id) => !arrivals.includes(id)).length);
		// The observer can open a waiting hand again after that seat takes its turn.
		paintHandAccess(element, hand, findElement, {
			reset: row.id === tablePosition.turnSeat,
			inert: tableScene.handsInert,
			label: formatWord("seat.hand", { name: names[0] }),
		});
		paintRungBar(readRungBar(element, findElement), rank, tablePosition.height);
		paintCollectAim(
			element,
			findElement,
			tablePosition.game === GAME.collect
				? () =>
						readBoardViews().renderCollectAim(
							rank.aimEntries,
							rank.matchedEntries,
							{
								service: (id) => collectServices.get(id),
								formatWord,
								escape: formatHtmlText,
							},
						)
				: null,
		);
	}
	applyTableLayout();
}

function paintFlashBoardCount(tablePosition) {
	if (tablePosition.game !== GAME.flash || tablePosition.flash.total === 1)
		return paintFlashCount(table, findElement, null);
	const board = tablePosition.flash.index + 1;
	const total = tablePosition.flash.total;
	paintFlashCount(table, findElement, {
		index: board,
		count: total,
		label: formatWord("score.flashBoard", { board: total - board + 1, total }),
		last: board === total,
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
	const lastCardStep = tablePosition.game === GAME.lastCard && action;
	const playsEffect =
		lastCardStep === "next" &&
		!tablePosition.question &&
		!isPlayingQuestionHidden(questionWindow);
	const { moves, cues } = tableScene;
	if (moves.some((move) => move.kind === "gather")) paintTableRebuild(table);
	const draws = moves
		.filter((move) => move.kind === "take")
		.map((move) => move.card);
	const beforeDraw =
		draws.length && tablePosition.rules.game.handSize
			? measureHandsBeforeDraw()
			: null;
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
	const started = events.some((event) => event.type === "started");
	const handover =
		!started && events.some((event) => event.type === "turnOpened");
	const receivingSeat =
		handover && draws.length ? previousView?.turnSeat : null;
	const deal = moves.filter(
		(move) => move.kind === "deal" || move.kind === "board-deal",
	);
	const receipts = deal.map((move) => move.card);
	if (receipts.length) paintOpeningDeal(table);
	if (
		tablePosition.game === GAME.collect &&
		tablePosition.rules.game.fixedListEntries !==
			previousView?.rules?.game.fixedListEntries
	) {
		const count = tablePosition.rules.game.fixedListEntries;
		const selected =
			count === gameData.offers[GAME.collect].defaultListEntries
				? ""
				: "services-" + count;
		paintCollectRulesAddress(pageDocument, selected);
	}
	if (started) {
		hideSetup(true);
		paintHiddenEnding(end);
		scrollToPageTop();
	}
	const drawButton = readDrawControl(pageDocument);
	const clockOnly =
		action === "clock" && previousView?.phase === tablePosition.phase;
	let question, questionMotion;
	const priorQuestionFocus = questionFocus;
	if (!clockOnly) {
		if (tableScene.questionWindow === "closed")
			hideQuestionWindow(!!tablePosition.covers.length);
		if (!tablePosition.question) clearQuestionPhase();
		const toPile = moves.find((move) => move.to === "pile");
		const origin = toPile && readPileMoveOrigin(toPile);
		paintPlayingHeading(
			pageDocument,
			table,
			formatGameName(tablePosition.game),
			tablePosition.way === ANSWERS_ALOUD ? ANSWERS_ALOUD : "",
		);
		paintPlaySeats(tablePosition, receivingSeat, [...draws, ...receipts]);
		const actions = tableScene.controls.map((control) => control.action);
		const canDraw = actions.some(({ type }) => type === "draw");
		showTableCentre(tablePosition, canDraw);
		paintDeckArrow(!motionBusy && tableScene.deckArrow);
		paintDrawControl(drawButton, canDraw);
		if (tableScene.pileShown) paintPile(tablePosition);
		if (toPile) {
			await startPileCardFlight(tablePosition, toPile, origin);
			if (soundOn) play(SOUND_KNOCK);
		}
		question = paintBoardPanel(tablePosition, { action, actions, handover });
		paintFlashBoardCount(tablePosition);
		await paintPlayCover(playing.table ?? tablePosition, action);
		if (!receivingSeat) {
			if (!moves.some((move) => move.kind === "gather"))
				paintTableOwl(tablePosition, actions, action);
			paintActingSeat(
				tablePosition,
				readMovingSeat(),
				tableScene.plates[readSeatId(readMovingSeat())].gold,
			);
		}
		const actor =
			tableScene.signals.actor && findPlaySeat(tableScene.signals.actor);
		applyTableLayout();
		if (question && tableScene.questionWindow !== "closed") {
			const landed =
				lastCardStep === "play"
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
				!previousView?.question?.judged
			)
				questionMotion = startLastCardVerdictMotion();
		}
	}
	paintTableClock(tablePosition);
	paintDecks(tablePosition);
	paintQuestionClock(tablePosition, events);
	if (question && !isPlayingQuestionHidden(questionWindow) && !questionMotion) {
		clearTablePauseFocus();
		focusStoredQuestionTarget(question.phase, priorQuestionFocus);
	}
	if (
		started &&
		isPlayingQuestionHidden(questionWindow) &&
		!tablePosition.covers.length
	) {
		if (isDrawControlShown(drawButton)) focusPlay(drawButton);
		else focusQuiet(readTableHeading(pageDocument));
	}
	if (receipts.length) {
		paintDealOwl(tablePosition);
		await startOpeningDealMotion(deal, { started });
		paintTableOwl(tablePosition, playing.actions(), "deal");
		light();
	} else {
		if (draws.length)
			await startSlotFlights(draws, "take", beforeDraw, paintHandArrival);
		if (receivingSeat) {
			await startHandoverDelay();
			paintPlaySeats(tablePosition);
			paintActingSeat(
				tablePosition,
				readMovingSeat(),
				tableScene.plates[readSeatId(readMovingSeat())].gold,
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
		if (playsEffect) {
			clearTurnLightHold();
			light();
		}
	}
	playSceneSounds(cues);
	for (const event of events) onTableEvent(event, tablePosition, action);
	if (!clockOnly && !tablePosition.covers.length)
		focusTableAfterPlay(tablePosition, {
			action,
			handover: handover && isPlayingQuestionHidden(questionWindow),
		});
	if (isSetupReview() && action && !playingClock) startPlayClock();
	await questionMotion;
	if (
		question &&
		!playing.table.covers.length &&
		!isPlayingQuestionHidden(questionWindow)
	) {
		playing.applyQuestionShown(tablePosition);
		if (questionMotion) {
			clearTablePauseFocus();
			focusStoredQuestionTarget(question.phase, priorQuestionFocus);
		}
	}
	previousView = tablePosition;
}
