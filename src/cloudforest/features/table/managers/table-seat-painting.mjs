// Paint the table's hands and plates from the scene's supplied values.
import { paintSeatNameWords } from "../views/seat-presentation.mjs";

import { formatHtmlText } from "../../../../shared/markup/escape.mjs";
import {
	findElement,
	pageDocument,
	selectElements,
	table,
} from "../../../adapters/board-page.mjs";
import { readBoardViews } from "../../../adapters/board-script.mjs";
import {
	ACTION_CHOOSE,
	ACTION_PLAY,
	ACTION_REMOVE,
	GAME,
} from "../../../consts/game-vocabulary.mjs";
import { isSharedPlace } from "../../../engine/table-seats.mjs";
import { formatWord } from "../../../shared/script-word-book.mjs";
import { readRungBar, readSeatScore } from "../adapters/table-elements.mjs";
import { formatHandZone } from "../engine/hands.mjs";
import { calculateLaidTiltShare } from "../engine/layout/laid-tilt.mjs";
import {
	buildCardFaces,
	findQuestionSeat,
	resolveCardFaceKind,
} from "../engine/table-scene.mjs";
import {
	paintAnswerCounts,
	paintCollectAim,
	paintHandAccess,
	paintHandCard,
	paintHandCardAction,
	paintHandCount,
	paintPlayableCard,
	paintRungProgress,
	paintSeatHand,
	paintSeatIdentity,
	paintSeatPlace,
	paintSettledHandArrival,
} from "../views/playing-seat.mjs";
import { paintFlashCount } from "../views/playing-table.mjs";
import { formatCardName } from "./card-names.mjs";
import { applyCardFace } from "./question-window.mjs";
import { buildBoardNames } from "./seat-names.mjs";
import {
	applyHandPositions,
	applyPortraitNames,
	applyScoreLine,
	formatPlaceLabel,
	isHandArrangementStacked,
} from "./seats.mjs";
import { collectServices, findPlaySeat, playing } from "./table-opening.mjs";
import { applyTableLayout } from "./table-scenery.mjs";

const PLATE_RUNG_FIELD = "rungOf";

const PLATE_POINTS_FIELD = "points";

const formatPlayPlace = (row, rows, firstPlace) => {
	return formatPlaceLabel(
		row.place,
		isSharedPlace(rows, row.place),
		firstPlace,
	);
};

const buildPlayScore = (tablePosition, row) => {
	if (tablePosition.game === GAME.lastCard)
		return { rightAnswers: row.rightAnswers };
	// On Ladder the plate names the top rung beside the reached one, so the rung bar needs no figure of its own.
	let field;
	if (tablePosition.game === GAME.ladder) {
		field = PLATE_RUNG_FIELD;
	} else {
		if (tablePosition.game === GAME.collect) {
			field = tablePosition.game;
		} else {
			field = PLATE_POINTS_FIELD;
		}
	}
	return { [field]: row.keys[0] };
};

const applyRungBar = (bar, rank, target) => {
	paintRungProgress({
		bar,
		shown: rank.rung !== undefined,
		value: rank.share * target,
		target,
	});
};

const buildHandSeats = (tablePosition, tableScene, receivingSeat) => {
	const { copies } = buildCardFaces(tablePosition);
	const inTurn = receivingSeat ?? tableScene.signals.inTurn;
	const ranks = tableScene.standings;
	const playerNames = buildBoardNames(tablePosition);
	const playable = new Map(
		tableScene.controls
			.map((control) => control.action)
			.filter((action) =>
				[ACTION_PLAY, ACTION_CHOOSE, ACTION_REMOVE].includes(action.type),
			)
			.map((action) => [action.id, action]),
	);
	const hasPlaces = ranks.some((row) => row.place !== ranks[0].place);
	return { copies, inTurn, ranks, playerNames, playable, hasPlaces };
};

const showHandCount = (seat, count) => {
	paintHandCount(
		seat,
		findElement,
		formatWord("deck.slotCount", { count }, count),
	);
};

export const buildSeatCardPresentation = (
	{ tablePosition, seat, id, playable, copyNumber, existing },
	tableScene,
) => {
	const tilt = calculateLaidTiltShare(id);
	const listItem = existing ?? pageDocument.createElement("li");
	paintHandCard({ row: listItem, id, tilt });
	applyCardFace({
		container: listItem,
		tablePosition,
		id,
		faceKind: resolveCardFaceKind(tablePosition),
		copyNumber,
	});
	const action = playable.get(id);
	if (
		action ||
		(seat === tablePosition.turnSeat && tablePosition.game !== GAME.collect)
	) {
		paintHandCardAction({
			page: pageDocument,
			row: listItem,
			findElement,
			action,
			formatCardName,
		});
		if (tableScene.lit.includes(id)) paintPlayableCard(listItem, findElement);
	}
	return listItem;
};

export const applyHandArrival = (id) => {
	const arrival = paintSettledHandArrival(table, id);
	const hasArrival = Boolean(arrival);
	if (hasArrival) showHandCount(arrival.seat, arrival.count);
};

export const applyTableSeats = (
	tablePosition,
	tableScene,
	{ receivingSeat, arrivals = [], paintCard },
) => {
	applyHandPositions(tablePosition, isHandArrangementStacked, receivingSeat);
	const { copies, inTurn, ranks, playerNames, playable, hasPlaces } =
		buildHandSeats(tablePosition, tableScene, receivingSeat);
	for (const row of tablePosition.seats) {
		const element = findPlaySeat(row.id);
		const names = [playerNames[row.id]];
		paintSeatIdentity({
			seat: element,
			selectElements,
			names,
			animals: row.animals,
			nameSeat: (nameElement, text) =>
				paintSeatNameWords(pageDocument, nameElement, text),
			signals: {
				turn: inTurn === row.id,
				asked: findQuestionSeat(tablePosition) === row.id,
			},
		});
		applyPortraitNames(element, row.animals);
		const rank = tableScene.plates[row.id];
		paintSeatPlace(element, findElement, {
			hidden: !hasPlaces || tablePosition.game === GAME.ladder,
			label: formatPlayPlace(
				rank,
				ranks,
				tablePosition.rules.shared.firstPlace,
			),
			place: rank.place,
			first: rank.place === tablePosition.rules.shared.firstPlace,
		});
		const score = readSeatScore(element, findElement);
		applyScoreLine(score, buildPlayScore(tablePosition, rank), {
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
		const ids = tablePosition.zones[formatHandZone(row.id)] ?? [];
		const hand = paintSeatHand({
			seat: element,
			findElement,
			selectElements,
			handState: {
				ids,
				hidden: !(tablePosition.rules.game.handSize && ids.length),
				renderCard: (id, existing) => ({
					row: paintCard({
						tablePosition,
						seat: row.id,
						id,
						playable,
						copyNumber: copies?.get(id),
						existing,
					}),
					arriving: arrivals.includes(id),
				}),
			},
		});
		showHandCount(element, ids.filter((id) => !arrivals.includes(id)).length);
		// The observer can open a waiting hand again after that seat takes its turn.
		paintHandAccess({
			seat: element,
			hand,
			findElement,
			access: {
				reset: row.id === tablePosition.turnSeat,
				inert: tableScene.handsInert,
				label: formatWord("seat.hand", { name: names[0] }),
			},
		});
		applyRungBar(readRungBar(element, findElement), rank, tablePosition.height);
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
	applyTableLayout(playing?.table);
};

export const applyFlashBoardCount = (tablePosition) => {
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
};
