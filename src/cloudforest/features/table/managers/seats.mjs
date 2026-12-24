// Place the seats and hands consistently as the table arrangement changes.
import { buildSeatPlaceWords } from "../../../shared/seat-places.mjs";
import {
	findElement,
	table,
	selectElements,
	pageDocument,
} from "../../../board-page.mjs";
import { tableSeats } from "../../../game-tables.mjs";
import { ring, VERDICT_RIGHT } from "../../../consts/game-vocabulary.mjs";
import {
	formatWord,
	formatWordParts,
} from "../../../adapters/script-words.mjs";
import { readSeatId } from "../views/acting-seat.mjs";
import {
	paintSeatNameWords,
	paintWrappedNameWords,
	paintPortraitLabel,
	paintSeatPosition,
	paintSeatScore,
	paintTableCentre,
	readSeatName,
	readTurnSeat,
	applyHandRailToggle,
} from "../views/table-seats.mjs";

let readTableScene;
let measureStackedHand;

export function bindSeats({
	readTableScene: readTableSceneInput,
	measureStackedHand: measureStackedHandInput,
}) {
	readTableScene = readTableSceneInput;
	measureStackedHand = measureStackedHandInput;
}

export function readTableTurnSeat() {
	return readTurnSeat(table, findElement, tableSeats);
}
export let isHandArrangementStacked;
export function applyHandPositions(tablePosition, isStacked, receivingSeat) {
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
		paintSeatPosition(element, ring[Number(slot) - 1], i < 0);
	}
}
export function showTableCentre(tablePosition, _canDraw) {
	paintTableCentre(table, findElement, findCentreContents(tablePosition));
}
export function applyWaitingHandToggle(button) {
	measureStackedHand(applyHandRailToggle(button, findElement));
}
export function readNameOf(seat) {
	return readSeatName(seat, findElement);
}
export function paintPortraitNames(seat, ids) {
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
}
export function paintSeatName(element, text) {
	paintSeatNameWords(pageDocument, element, text);
}
export function paintWrappedNames() {
	paintWrappedNameWords(pageDocument, selectElements);
}
export function formatPlaceLabel(place, shared) {
	const { label, suffix } = buildSeatPlaceWords(place, shared);
	return formatWord(label, { count: place, suffix: formatWord(suffix) });
}
export function paintScoreLine(element, score, fields = {}) {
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
}

function findCentreContents(tablePosition) {
	const hasHand = Boolean(tablePosition.rules.game.handSize);
	const timer = hasHand;
	const deck = readTableScene().deck.shown;
	const pile = readTableScene().pileShown;
	return { deck, pile, timer };
}
