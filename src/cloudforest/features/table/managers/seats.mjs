// Place the seats and hands consistently as the table arrangement changes.

import {
	findElement,
	pageDocument,
	selectElements,
	table,
} from "../../../adapters/board-page.mjs";
import { gameData, tableSeats } from "../../../adapters/game-tables.mjs";
import { VERDICT_RIGHT } from "../../../consts/game-vocabulary.mjs";
import { findSeatScreenPlace } from "../../../engine/table-seats.mjs";
import {
	formatWord,
	formatWordParts,
} from "../../../shared/script-word-book.mjs";
import { buildSeatPlaceWords } from "../../../shared/seat-places.mjs";
import { readHandRail } from "../adapters/hand-rail.mjs";
import { readSeatId, readTurnSeat } from "../adapters/table-elements.mjs";
import {
	paintHandRailToggle,
	paintPortraitLabel,
	paintSeatPosition,
	paintSeatScore,
	paintTableCentre,
	paintWrappedNameWords,
} from "../views/seat-presentation.mjs";

let readTableScene;

let measureStackedHand;

export let isHandArrangementStacked;

const findCentreContents = (tablePosition) => {
	const hasHand = Boolean(tablePosition.rules.game.handSize);
	const timer = hasHand;
	const deck = readTableScene().deck.shown;
	const pile = readTableScene().pileShown;
	return { deck, pile, timer };
};

export const bindSeats = ({
	readTableScene: readTableSceneInput,
	measureStackedHand: measureStackedHandInput,
}) => {
	readTableScene = readTableSceneInput;
	measureStackedHand = measureStackedHandInput;
};

export const readTableTurnSeat = () => {
	return readTurnSeat(table, findElement, tableSeats);
};

export const applyHandPositions = (tablePosition, isStacked, receivingSeat) => {
	isHandArrangementStacked = isStacked;
	const active = tablePosition.seats.map((row) => row.id);
	const turn =
		isStacked && tablePosition.rules.game.handSize
			? active.indexOf(receivingSeat ?? tablePosition.turnSeat)
			: 0;
	for (const element of tableSeats) {
		const id = readSeatId(element),
			i = active.indexOf(id);
		const slot =
			i < 0 || turn < 1
				? id
				: active[(i - turn + active.length) % active.length];
		paintSeatPosition(
			element,
			findSeatScreenPlace(slot, gameData.layout),
			i < 0,
		);
	}
};

export const showTableCentre = (tablePosition) => {
	paintTableCentre(table, findElement, findCentreContents(tablePosition));
};

export const applyWaitingHandToggle = (button) => {
	const { seat, hand, open } = readHandRail(button, findElement);
	paintHandRailToggle({ seat, button, open: !open });
	measureStackedHand(hand);
};

export const applyPortraitNames = (seat, ids) => {
	const label = formatWord("seat.portraits", {
		animals: formatWord(`review.animals.${ids[0]}`),
	});
	paintPortraitLabel({
		seat,
		findElement,
		selectElements,
		label,
		formatWordParts,
	});
};

export const applyWrappedNames = () => {
	paintWrappedNameWords(pageDocument, selectElements);
};

export const formatPlaceLabel = (place, shared, firstPlace) => {
	const { label, suffix } = buildSeatPlaceWords(place, shared, firstPlace);
	return formatWord(label, { count: place, suffix: formatWord(suffix) });
};

export const applyScoreLine = (element, score, fields = {}) => {
	const pairs = Object.entries(score).map(([key, value]) => ({
		label: key === VERDICT_RIGHT ? "score.answerTotal" : `score.${key}`,
		value,
	}));
	paintSeatScore({
		page: pageDocument,
		element,
		scores: pairs,
		fields,
		words: {
			formatWord,
			formatWordParts,
		},
	});
};
