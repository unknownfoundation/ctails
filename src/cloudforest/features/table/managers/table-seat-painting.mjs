// Paint the table's hands and plates from the scene's supplied values.
import { readBoardViews } from "../adapters/board-script.mjs";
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
} from "../views/playing-seat.mjs";
import {
	playingCards,
	collectServices,
	findPlaySeat,
} from "./table-opening.mjs";
import { applyTableLayout } from "./table-scenery.mjs";
import {
	pageDocument,
	findElement,
	selectElements,
	table,
} from "../../../board-page.mjs";
import { paintFlashCount } from "../views/playing-table.mjs";
import { stackedArrangement } from "../../../game-tables.mjs";
import {
	paintPhysicalCard,
	paintTableCard,
	readCardCopyNumbers,
} from "./question-window.mjs";
import {
	GAME,
	ACTION_CHOOSE,
	ACTION_REMOVE,
	ACTION_PLAY,
} from "../../../consts/game-vocabulary.mjs";
import {
	formatPlaceLabel,
	applyHandPositions,
	paintSeatName,
	paintPortraitNames,
	paintScoreLine,
} from "./seats.mjs";
import { calculateLaidTiltShare } from "../engine/layout/laid-tilt.mjs";
import { formatWord } from "../../../adapters/script-words.mjs";
import { formatHtmlText } from "../../../../shared/markup/escape.mjs";
import { buildCollectFaceMarkup } from "./collect-face-markup.mjs";
import { formatCardName } from "./card-names.mjs";
import { buildBoardNames } from "./deferred-board-views.mjs";

const PLATE_RUNG_FIELD = "rungOf";
const PLATE_POINTS_FIELD = "points";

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
}

function paintRungBar(bar, rank, target) {
	paintRungProgress({
		bar,
		shown: rank.rung !== undefined,
		value: rank.share * target,
		target,
	});
}

export function paintSeatCard(
	tablePosition,
	{ seat, id, playable, copyNumber, existing },
	tableScene,
) {
	const tilt = calculateLaidTiltShare(id);
	const listItem = buildHandCard({ page: pageDocument, existing, id, tilt });
	const card = tablePosition.cardPlaces
		? tablePosition.cardPlaces[id]
		: playingCards.get(id);
	if (
		tablePosition.game === GAME.lastCard ||
		tablePosition.game === GAME.ladder
	)
		paintPhysicalCard({
			container: listItem,
			place: card,
			tablePosition,
			copyNumber,
		});
	else if (tablePosition.game === GAME.collect)
		paintCardMarkup(listItem, buildCollectFaceMarkup(card));
	else paintTableCard(listItem, card);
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
}
export function showHandCount(seat, count) {
	paintHandCount(
		seat,
		findElement,
		formatWord("deck.slotCount", { count }, count),
	);
}

function buildHandSeats(tablePosition, tableScene, receivingSeat) {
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
			.filter((action) =>
				[ACTION_PLAY, ACTION_CHOOSE, ACTION_REMOVE].includes(action.type),
			)
			.map((action) => [action.id, action]),
	);
	const hasPlaces = ranks.some((row) => row.place !== ranks[0].place);
	return { copies, inTurn, ranks, playerNames, playable, hasPlaces };
}

export function paintTableSeats(
	tablePosition,
	tableScene,
	{ receivingSeat, arrivals = [], paintCard },
) {
	applyHandPositions(tablePosition, stackedArrangement.matches, receivingSeat);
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
			nameSeat: paintSeatName,
			signals: {
				turn: inTurn === row.id,
				asked:
					tablePosition.question?.seats.length === 1 &&
					tablePosition.question.seats.includes(row.id),
			},
		});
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
		const ids = tablePosition.zones[`hand:${row.id}`] ?? [];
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

export function paintFlashBoardCount(tablePosition) {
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
