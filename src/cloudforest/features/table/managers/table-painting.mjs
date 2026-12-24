// A card already in the hand keeps its element, so a change of mode (a fan, then open) is one transition of that element's place.
import { readBoardViews } from "../adapters/board-script.mjs";
import { suitWord } from "../../../shared/suit-words.mjs";
import {
	clearPageInterval,
	scrollToPageTop,
} from "../../../adapters/page-lifecycle.mjs";
import { observePlayPage } from "../adapters/play-page.mjs";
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
	drawRungBar,
	markPlayableCard,
	paintAnswerCounts,
	paintCollectAim,
	paintHandAccess,
	paintHandCardAction,
	paintHandCount,
	paintSeatHand,
	paintSeatIdentity,
	paintSeatPlace,
	prepareHandCard,
	readRungBar,
	readSeatScore,
	settleHandArrival,
} from "../views/playing-seat.mjs";
import {
	beginTableRebuild,
	hasPlayingCover,
	hideEndOnPlay,
	isDrawControlShown,
	isPlayingQuestionHidden,
	paintCollectRulesAddress,
	paintDrawControl,
	paintFlashCount,
	paintPlayingHeading,
	paintPlayingSeatCount,
	paintQuestionInert,
	readPlayingFocus,
	showOpeningDeal,
	showPlayingTable,
} from "../views/playing-table.mjs";
import {
	playing,
	reviewing,
	markTableLost,
	playingCards,
	collectServices,
	playSeat,
	playingGame,
	showCardCaptions,
} from "./table-opening.mjs";
import {
	motionBusy,
	finishTableMotion,
	freezeTableMotion,
	startTableMotion,
	paintDeckArrow,
	pileMoveOrigin,
	movePileCard,
	moveToSlots,
	measureHandsBeforeDraw,
	moveOpeningDeal,
	settleHandover,
	shufflePile,
} from "./table-motion.mjs";
import { layOutTable } from "./table-scenery.mjs";
import {
	pageDocument,
	$,
	table,
	$$,
	main,
	address,
	PARAM,
	end,
	SOUND_KNOCK,
} from "../../../board-page.mjs";
import { narrow, gameData } from "../../../game-tables.mjs";
import {
	sendPlay,
	visibilityMove,
	playingClock,
	armPlayClock,
	resumeAfterRulesOnPageReturn,
} from "./table-session-actions.mjs";
import { coverGame, paintPlayCover, leaveEndedTable } from "./pause.mjs";
import {
	closeQuestionWindow,
	paintPhysicalCard,
	paintTableCard,
	readCardCopyNumbers,
	questionWindow,
	restoreQuestionFocus,
	questionPhase,
	paintPile,
	questionFocus,
	clearQuestionPhase,
	paintQuestionContents,
	paintQuestionAttribution,
	openQuestionWindow,
} from "./question-window.mjs";
import {
	COVER_PAUSED,
	ANSWERS_ALOUD,
	GAME,
} from "../../../consts/game-vocabulary.mjs";
import {
	placeLabel,
	positionHands,
	setName,
	paintPortraitNames,
	scoreLine,
	showTableCentre,
	mover,
} from "./seats.mjs";
import { calculateLaidTiltShare } from "../engine/layout/laid-tilt.mjs";
import { word, gameName } from "../../../adapters/script-words.mjs";
import { formatHtmlText } from "../../../../shared/markup/escape.mjs";
import { cardName } from "./card-names.mjs";
import {
	boardNames,
	sceneOf,
	paintBoardPanel,
} from "./deferred-board-views.mjs";
import { COVER_ACTIONS } from "../engine/table.mjs";
import { showGameProblem } from "../../../adapters/parts.mjs";
import {
	foldLastCardQuestion,
	openLastCardQuestion,
	swapLastCardVerdict,
} from "./pile-motion.mjs";
import { soundOn, play } from "../../../adapters/sound-cues.mjs";
import { paintTableClock, paintQuestionClock } from "./clock-display.mjs";
import { clearTablePauseFocus, focusPlay, focusQuiet } from "./focus.mjs";
let paintTableOwl;
let updatePlayWake;
let soundScene;
let focusTableAfterPlay;
let releaseTurnLight;
let showPlayReport;
let freezeTurnLight;
let paintActingSeat;
let paintDecks;
let paintDealOwl;
let light;
let playTableEvent;
let isSetupReview;
let readCheckpointStore;
let showTabsNotice;
let observeViewportResize;
let closeSet;
export function connectTablePainting({
	observeViewportResize: observeResize,
	paintTableOwl: paintTableOwlInput,
	updatePlayWake: updatePlayWakeInput,
	soundScene: soundSceneInput,
	focusTableAfterPlay: focusTableAfterPlayInput,
	releaseTurnLight: releaseTurnLightInput,
	showPlayReport: showPlayReportInput,
	freezeTurnLight: freezeTurnLightInput,
	paintActingSeat: paintActingSeatInput,
	paintDecks: paintDecksInput,
	paintDealOwl: paintDealOwlInput,
	light: lightInput,
	playTableEvent: playTableEventInput,
	isSetupReview: readSetupReview,
	readCheckpointStore: checkpointStore,
	showTabsNotice: showConflictNotice,
	closeSet: closeSetup,
}) {
	observeViewportResize = observeResize;
	paintTableOwl = paintTableOwlInput;
	updatePlayWake = updatePlayWakeInput;
	soundScene = soundSceneInput;
	focusTableAfterPlay = focusTableAfterPlayInput;
	releaseTurnLight = releaseTurnLightInput;
	showPlayReport = showPlayReportInput;
	freezeTurnLight = freezeTurnLightInput;
	paintActingSeat = paintActingSeatInput;
	paintDecks = paintDecksInput;
	paintDealOwl = paintDealOwlInput;
	light = lightInput;
	playTableEvent = playTableEventInput;
	isSetupReview = readSetupReview;
	readCheckpointStore = checkpointStore;
	showTabsNotice = showConflictNotice;
	closeSet = closeSetup;
}
export function receiveHandCard(id) {
	const arrival = settleHandArrival(table, id);
	if (arrival) showHandCount(arrival.seat, arrival.count);
}
export function readScene(t, events, focusedCard = null) {
	return sceneOf(t, events, {
		actions: playing.actions(),
		rule: playingGame,
		variants: gameData.shared.owlVariants,
		captionsShown: showCardCaptions,
		focusedCard,
		previous: previousView,
		boardLines: gameData.owlBoardLines,
	});
}
export async function paintPlaying(t, events, action) {
	if (!t || events.some((e) => e.type === "newerTableFound"))
		return paintPosition(t, events, action);
	const scene = readScene(t, events);
	if (motionBusy && action === "clock") return;
	freezeTableMotion(Boolean(t.covers.length));
	if (motionBusy && action && COVER_ACTIONS.includes(action)) {
		tableScene = scene;
		soundScene(scene.cues);
		await paintPlayCover(t, action);
		if (action === "resume" && !t.covers.length) {
			if (isPlayingQuestionHidden(questionWindow))
				focusTableAfterPlay(t, { action });
			else restoreQuestionFocus(questionPhase);
		}
		return;
	}
	tableScene = scene;
	if (
		scene.moves.length ||
		(action === "next" && !isPlayingQuestionHidden(questionWindow))
	) {
		startTableMotion(
			() => paintPosition(t, events, action),
			showGameProblem,
			() => {
				paintDeckArrow(tableScene.deckArrow);
				paintLadderFocus(readPlayingFocus(pageDocument));
			},
		);
		return;
	}
	return paintPosition(t, events, action);
}
export let tableScene;
export let previousView;
export function resetPreviousView() {
	previousView = null;
}
export function rememberTableScene(scene) {
	tableScene = scene;
}

export function initializeTablePainting() {
	observeViewportResize(() => {
		finishTableMotion();
		layOutTable();
	});
	// Bring the whole face into the rail even if native focus considers a partial face visible.
	observePlayPage(pageDocument, {
		focusIn(card) {
			showFocusedHandCard(card, narrow.matches);
			paintLadderFocus(card);
		},
		focusOut: paintLadderFocus,
		freeze: () => sendPlay("sleep"),
		async resume() {
			await sendPlay("wake");
			await resumeAfterRulesOnPageReturn();
		},
		hide: () => sendPlay("hide"),
		show(persisted) {
			if (persisted && playing?.table) visibilityMove();
		},
		storage(key) {
			if (
				reviewing ||
				isSetupReview() ||
				!playing?.table ||
				playing.table.endReason
			)
				return;
			const checkpoints = readCheckpointStore();
			if (!checkpoints.observes(key) || checkpoints.matches(playing.table))
				return;
			conflictCover();
		},
	});
}

function paintLadderFocus(focused) {
	const t = playing?.table;
	if (
		motionBusy ||
		t?.game !== GAME.ladder ||
		t.question ||
		t.covers.length ||
		t.endReason
	)
		return;
	tableScene = readScene(t, [], readFocusedCard(focused));
	paintTableOwl(t, playing.actions(), "focus");
}

function conflictCover() {
	markTableLost();
	closeQuestionWindow();
	updatePlayWake();
	clearPageInterval(playingClock);
	coverGame(true, COVER_PAUSED);
	showTabsNotice();
}

function playPlace(row, rows) {
	return placeLabel(
		row.place,
		rows.filter((r) => r.place === row.place).length > 1,
	);
}

function playScore(t, row) {
	if (t.game === GAME.lastCard) return { rightAnswers: row.rightAnswers };
	// On Ladder the plate names the top rung beside the reached one, so the rung bar needs no figure of its own.
	const PLATE_RUNG_FIELD = "rungOf";
	const PLATE_POINTS_FIELD = "points";
	const field =
		t.game === GAME.ladder
			? PLATE_RUNG_FIELD
			: t.game === GAME.collect
				? t.game
				: PLATE_POINTS_FIELD;
	return { [field]: row.keys[0] };
}

function paintRungBar(bar, rank, target) {
	drawRungBar(bar, rank.rung !== undefined, rank.share * target, target);
}

function paintHandCard(t, seat, id, playable, copyNumber, existing) {
	const tilt = calculateLaidTiltShare(id);
	const li = prepareHandCard(pageDocument, existing, id, tilt);
	const card = t.cardPlaces ? t.cardPlaces[id] : playingCards.get(id);
	if (t.game === GAME.lastCard || t.game === GAME.ladder)
		paintPhysicalCard(li, card, t, copyNumber);
	else if (t.game === GAME.collect)
		paintCardMarkup(
			li,
			readBoardViews().collectFace(card, {
				service: collectServices.get(card.service),
				word,
				suitWord,
				escape: formatHtmlText,
			}),
		);
	else paintTableCard(li, card);
	const action = playable.get(id);
	if (action || (seat === t.turnSeat && t.game !== GAME.collect)) {
		paintHandCardAction(pageDocument, li, $, action, cardName);
		if (tableScene.lit.includes(id)) markPlayableCard(li, $);
	}
	return li;
}
function showHandCount(seat, count) {
	paintHandCount(seat, $, word("deck.slotCount", { count }, count));
}

function projectHandSeats(t, receivingSeat) {
	const copies =
		t.cardPlaces && t.game !== GAME.collect ? readCardCopyNumbers(t) : null;
	const inTurn = receivingSeat ?? tableScene.signals.inTurn;
	const ranks = tableScene.standings;
	const playerNames = boardNames(t);
	const playable = new Map(
		tableScene.controls
			.map((control) => control.action)
			.filter((a) => ["play", "choose", "remove"].includes(a.type))
			.map((a) => [a.id, a]),
	);
	const hasPlaces = ranks.some((row) => row.place !== ranks[0].place);
	return { copies, inTurn, ranks, playerNames, playable, hasPlaces };
}

function paintPlaySeats(t, receivingSeat, arrivals = []) {
	positionHands(t, narrow.matches, receivingSeat);
	const { copies, inTurn, ranks, playerNames, playable, hasPlaces } =
		projectHandSeats(t, receivingSeat);
	for (const row of t.seats) {
		const el = playSeat(row.id);
		const names = [playerNames[row.id]];
		paintSeatIdentity(el, $$, names, row.animals, setName, {
			turn: inTurn === row.id,
			asked:
				t.question?.seats.length === 1 && t.question.seats.includes(row.id),
		});
		paintPortraitNames(el, row.animals);
		const rank = tableScene.plates[row.id];
		paintSeatPlace(el, $, {
			hidden: !hasPlaces || t.game === GAME.ladder,
			label: playPlace(rank, ranks),
			place: rank.place,
			first: rank.place === t.rules.shared.firstPlace,
		});
		const score = readSeatScore(el, $);
		scoreLine(score, playScore(t, rank), { target: String(t.height) });
		const { rightAnswers: right, missedAnswers: missed } = rank;
		const shown = word(
			t.game === GAME.lastCard
				? "seat.lastCardAnswerCounts"
				: "seat.answerCounts",
			{ right, missed },
		);
		paintAnswerCounts(el, $, {
			shown,
			spoken: word("seat.answerCountsSpoken", { right, missed }),
			right,
			missed,
		});
		const ids = t.zones["hand:" + row.id] ?? [];
		const hand = paintSeatHand(el, $, $$, {
			ids,
			hidden: !t.rules.game.handSize || !ids.length,
			renderCard: (id, existing) => ({
				row: paintHandCard(t, row.id, id, playable, copies?.get(id), existing),
				arriving: arrivals.includes(id),
			}),
		});
		showHandCount(el, ids.filter((id) => !arrivals.includes(id)).length);
		// The observer can open a waiting hand again after that seat takes its turn.
		paintHandAccess(el, hand, $, {
			reset: row.id === t.turnSeat,
			inert: tableScene.handsInert,
			label: word("seat.hand", { name: names[0] }),
		});
		paintRungBar(readRungBar(el, $), rank, t.height);
		paintCollectAim(
			el,
			$,
			t.game === GAME.collect
				? () =>
						readBoardViews().collectAim(rank.aimEntries, rank.matchedEntries, {
							service: (id) => collectServices.get(id),
							word,
							escape: formatHtmlText,
						})
				: null,
		);
	}
	layOutTable();
}

function paintFlashBoardCount(t) {
	if (t.game !== GAME.flash || t.flash.total === 1)
		return paintFlashCount(table, $, null);
	const board = t.flash.index + 1;
	const total = t.flash.total;
	paintFlashCount(table, $, {
		index: board,
		count: total,
		label: word("score.flashBoard", { board: total - board + 1, total }),
		last: board === total,
	});
}

async function paintFinishedTable(t, action, moves, draws, beforeDraw) {
	const leaving = moves.find((move) => move.to === "pile");
	const origin = leaving && pileMoveOrigin(leaving);
	if (tableScene.pileShown) paintPile(t);
	closeQuestionWindow();
	clearPageInterval(playingClock);
	updatePlayWake();
	paintPlayingSeatCount(main, table, t.seats.length);
	paintPlaySeats(t, null, draws);
	if (leaving) await movePileCard(t, leaving, origin);
	if (draws.length)
		await moveToSlots(draws, "take", beforeDraw, receiveHandCard);
	releaseTurnLight();
	if (hasPlayingCover(table)) coverGame(false);
	return showPlayReport(
		t,
		!reviewing || !!action || address.get(PARAM.ceremony) === "1",
	);
}

async function paintPosition(t, events, action) {
	if (events.some((e) => e.type === "newerTableFound")) {
		conflictCover();
		return;
	}
	if (!t) return;
	const lastCardStep = t.game === GAME.lastCard && action;
	const playsEffect =
		lastCardStep === "next" &&
		!t.question &&
		!isPlayingQuestionHidden(questionWindow);
	const { moves, cues } = tableScene;
	if (moves.some((move) => move.kind === "gather")) beginTableRebuild(table);
	const draws = moves
		.filter((move) => move.kind === "take")
		.map((move) => move.card);
	const beforeDraw =
		draws.length && t.rules.game.handSize ? measureHandsBeforeDraw() : null;
	if (lastCardStep === "play" || playsEffect) freezeTurnLight();
	if (playsEffect) await foldLastCardQuestion();
	if (t.report) {
		return paintFinishedTable(t, action, moves, draws, beforeDraw);
	}
	const abandoned = events.find((e) => e.type === "abandoned");
	if (abandoned) {
		clearPageInterval(playingClock);
		updatePlayWake();
		leaveEndedTable();
		return;
	}
	showPlayingTable(
		main,
		table,
		t.game,
		Boolean(t.rules.game.handSize),
		t.seats.length,
	);
	const started = events.some((e) => e.type === "started");
	const handover =
		!started && events.some((event) => event.type === "turnOpened");
	const receivingSeat =
		handover && draws.length ? previousView?.turnSeat : null;
	const deal = moves.filter(
		(move) => move.kind === "deal" || move.kind === "board-deal",
	);
	const receipts = deal.map((move) => move.card);
	if (receipts.length) showOpeningDeal(table);
	if (
		t.game === GAME.collect &&
		t.rules.game.fixedListEntries !== previousView?.rules?.game.fixedListEntries
	) {
		const count = t.rules.game.fixedListEntries;
		const selected =
			count === gameData.offers[GAME.collect].defaultListEntries
				? ""
				: "services-" + count;
		paintCollectRulesAddress(pageDocument, selected);
	}
	if (started) {
		closeSet(true);
		hideEndOnPlay(end);
		scrollToPageTop();
	}
	const drawButton = readDrawControl(pageDocument);
	const clockOnly = action === "clock" && previousView?.phase === t.phase;
	let question, questionMotion;
	const priorQuestionFocus = questionFocus;
	if (!clockOnly) {
		if (tableScene.questionWindow === "closed")
			closeQuestionWindow(!!t.covers.length);
		if (!t.question) clearQuestionPhase();
		const toPile = moves.find((move) => move.to === "pile");
		const origin = toPile && pileMoveOrigin(toPile);
		paintPlayingHeading(
			pageDocument,
			table,
			gameName(t.game),
			t.way === ANSWERS_ALOUD ? ANSWERS_ALOUD : "",
		);
		paintPlaySeats(t, receivingSeat, [...draws, ...receipts]);
		const actions = tableScene.controls.map((control) => control.action);
		const canDraw = actions.some(({ type }) => type === "draw");
		showTableCentre(t, canDraw);
		paintDeckArrow(!motionBusy && tableScene.deckArrow);
		paintDrawControl(drawButton, canDraw);
		if (tableScene.pileShown) paintPile(t);
		if (toPile) {
			await movePileCard(t, toPile, origin);
			if (soundOn) play(SOUND_KNOCK);
		}
		question = paintBoardPanel(t, { action, actions, handover });
		paintFlashBoardCount(t);
		await paintPlayCover(playing.table ?? t, action);
		if (!receivingSeat) {
			if (!moves.some((move) => move.kind === "gather"))
				paintTableOwl(t, actions, action);
			paintActingSeat(t, mover(), tableScene.plates[readSeatId(mover())].gold);
		}
		const actor =
			tableScene.signals.actor && playSeat(tableScene.signals.actor);
		layOutTable();
		if (question && tableScene.questionWindow !== "closed") {
			const landed =
				lastCardStep === "play"
					? readFlightBounds(readTopPileCard(table, $))
					: null;
			paintQuestionContents(t.game, question);
			paintQuestionAttribution(t, actor);
			openQuestionWindow();
			if (landed) {
				paintQuestionInert(questionWindow, true);
				questionMotion = openLastCardQuestion(landed).finally(() => {
					paintQuestionInert(questionWindow, false);
				});
			}
			if (lastCardStep && t.question.judged && !previousView?.question?.judged)
				questionMotion = swapLastCardVerdict();
		}
	}
	paintTableClock(t);
	paintDecks(t);
	paintQuestionClock(t, events);
	if (question && !isPlayingQuestionHidden(questionWindow) && !questionMotion) {
		clearTablePauseFocus();
		restoreQuestionFocus(question.phase, priorQuestionFocus);
	}
	if (started && isPlayingQuestionHidden(questionWindow) && !t.covers.length) {
		if (isDrawControlShown(drawButton)) focusPlay(drawButton);
		else focusQuiet(readTableHeading(pageDocument));
	}
	if (receipts.length) {
		paintDealOwl(t);
		await moveOpeningDeal(deal, { started });
		paintTableOwl(t, playing.actions(), "deal");
		light();
	} else {
		if (draws.length)
			await moveToSlots(draws, "take", beforeDraw, receiveHandCard);
		if (receivingSeat) {
			await settleHandover();
			paintPlaySeats(t);
			paintActingSeat(t, mover(), tableScene.plates[readSeatId(mover())].gold);
			paintTableOwl(t, playing.actions(), action);
		}
		const gathered = moves.find((move) => move.kind === "gather");
		if (gathered) {
			paintTableOwl(t, playing.actions(), action);
			await shufflePile({ cards: gathered.card, position: t });
			tableScene = readScene(playing.table, []);
			paintTableOwl(playing.table, playing.actions(), action);
		}
		if (playsEffect) {
			releaseTurnLight();
			light();
		}
	}
	soundScene(cues);
	for (const event of events) playTableEvent(event, t, action);
	if (!clockOnly && !t.covers.length)
		focusTableAfterPlay(t, {
			action,
			handover: handover && isPlayingQuestionHidden(questionWindow),
		});
	if (isSetupReview() && action && !playingClock) armPlayClock();
	await questionMotion;
	if (
		question &&
		!playing.table.covers.length &&
		!isPlayingQuestionHidden(questionWindow)
	) {
		playing.questionShown(t);
		if (questionMotion) {
			clearTablePauseFocus();
			restoreQuestionFocus(question.phase, priorQuestionFocus);
		}
	}
	previousView = t;
}
