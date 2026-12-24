// the stump is drawn in a box of this size and stretched to the table, which squeezes its rings one way more than the other
import { buildSeatPlaceWords } from "../../../shared/seat-places.mjs";
import { $, table, $$, pageDocument } from "../../../board-page.mjs";
import { seats } from "../../../game-tables.mjs";
import { RING, VERDICT_RIGHT } from "../../../consts/game-vocabulary.mjs";
import { word, wordParts } from "../../../adapters/script-words.mjs";
import { readSeatId } from "../views/acting-seat.mjs";
import {
	drawSeatName,
	drawWrappedNames,
	paintPortraitLabel,
	paintSeatPosition,
	paintSeatScore,
	paintTableCentre,
	readSeatName,
	readTurnSeat,
	toggleHandRail,
} from "../views/table-seats.mjs";

let readTableScene;
let measureStackedHand;

export function connectSeats({
	readTableScene: readTableSceneInput,
	measureStackedHand: measureStackedHandInput,
}) {
	readTableScene = readTableSceneInput;
	measureStackedHand = measureStackedHandInput;
}

export function mover() {
	return readTurnSeat(table, $, seats);
}
export let handsOnPhone;
export function positionHands(t, phone, receivingSeat) {
	handsOnPhone = phone;
	const active = t.seats.map((row) => row.id);
	const turn =
		phone && t.rules.game.handSize
			? active.indexOf(receivingSeat ?? t.turnSeat)
			: 0;
	for (const el of seats) {
		const id = readSeatId(el),
			i = active.indexOf(id);
		const slot =
			i < 0 || turn < 1
				? id
				: active[(i - turn + active.length) % active.length];
		paintSeatPosition(el, RING[Number(slot) - 1], i < 0);
	}
}
export function showTableCentre(t, _canDraw) {
	paintTableCentre(table, $, findCentreContents(t));
}
export function toggleWaitingHand(button) {
	measureStackedHand(toggleHandRail(button, $));
}
export function nameOf(seat) {
	return readSeatName(seat, $);
}
export function paintPortraitNames(seat, ids) {
	const label = word("seat.portraits", {
		animals: word("review.animals." + ids[0]),
	});
	paintPortraitLabel(seat, $, $$, label, wordParts);
}
// a name breaks only at a space; each word of a name stands in a span that does not break (.w)
export function setName(el, text) {
	drawSeatName(pageDocument, el, text);
}
export function wrapNames() {
	drawWrappedNames(pageDocument, $$);
}
export function placeLabel(place, shared) {
	const { label, suffix } = buildSeatPlaceWords(place, shared);
	return word(label, { count: place, suffix: word(suffix) });
}
export function scoreLine(el, score, fields = {}) {
	const pairs = Object.entries(score).map(([key, value]) => ({
		label: key === VERDICT_RIGHT ? "score.answerTotal" : "score." + key,
		value,
	}));
	paintSeatScore(pageDocument, el, pairs, fields, { word, wordParts });
}

function findCentreContents(t) {
	const hasHand = Boolean(t.rules.game.handSize);
	const timer = hasHand;
	const deck = readTableScene().deck.shown;
	const pile = readTableScene().pileShown;
	return { deck, pile, timer };
}
