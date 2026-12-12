// Collect: a seat plays a card it does not need from its hand and answers it. A right answer sends the card to the pile and
// the seat takes the deck's top in its place; a wrong or late one leaves the card in the hand, to be asked again with
// another question. A seat finishes when its hand fills its list of services; a joker fills any one missing entry.
import { STATE_QUESTION, VERDICT_RIGHT } from "../game-vocabulary.mjs";
import { countDecksLeft } from "../deck/card-deck.mjs";
import { hasConservedPlaceCount } from "../deck/card-places.mjs";
import { JOKER_KIND_ID } from "../deck/deck-vocabulary.mjs";
import { handReceipts } from "../deck/random-draws.mjs";
import { GAME } from "../offer.mjs";
import {
	prepareCollect,
	listCollectIcons,
	calculateCollectDeckCounts,
} from "./collect-supply.mjs";
import { clockwiseSeat, handZone, orderSeatsFromStarter } from "../hands.mjs";
import { findQuestionCandidates } from "../questions/question-ledger.mjs";
import { rankSeats } from "../table-rank.mjs";

const COLLECT_STATE_KEYS = ["aims"];
const CHOOSE = "ready";
const JUDGED = "judged";
const OWING = "owing";
const LIST_MET = "list-met";
const REFILL = "refill";

const findNextSeat = (table, seat = table.turnSeat) =>
	clockwiseSeat(table, seat, table.rules.shared.starterAdvance);

export function chooseCollectListRule(rule, count) {
	if (!rule.listKits) return rule;
	const { defaultListEntries, unit, ...settings } = rule;
	const { services, ...kit } = rule.listKits.find(
		(row) => row.services === count,
	);
	return Object.fromEntries(
		Object.entries(settings).flatMap(([key, value]) =>
			key === "listKits"
				? [
						["fixedListEntries", services],
						["targetKitByType", kit],
					]
				: [[key, value]],
		),
	);
}

export function calculateCollectProgress(entries, places) {
	const available = [...places];
	const matched = entries.map((service) => {
		const index = available.findIndex((place) => place.service === service);
		if (index < 0) return false;
		available.splice(index, 1);
		return true;
	});
	let jokers = available.filter((place) => place.kind === JOKER_KIND_ID).length;
	return matched.map((exact) => {
		if (exact || jokers === 0) return exact;
		jokers--;
		return true;
	});
}

// A card asks about another service in the selected areas; where none is free, any free question at its height will do,
// so a hand is never left without a card to play.
const canAskCollectQuestion = (question, place) =>
	place.service === undefined || question.service !== place.service;

export function buildCollectStandings(table) {
	const { aims } = table.collect;
	return table.seats.map(({ id: seat }) => {
		const matched = findMatchedEntries(table, seat);
		return {
			seat,
			keys: [matched.filter(Boolean).length],
			aimEntries: aims[seat],
			matchedEntries: matched,
		};
	});
}

function findMatchedEntries(table, seat) {
	return calculateCollectProgress(
		table.collect.aims[seat],
		table.zones[handZone(seat)].map((id) => table.cardPlaces[id]),
	);
}

// Giving up a card requires an available question at its height.
function listPlayActions(table, { askable }) {
	const seat = table.turnSeat;
	return table.zones[handZone(seat)]
		.filter(askable)
		.map((id) => ({ type: "play", seat, id }));
}

function findCollectQuestionCandidates(table, id, bands) {
	const matches = findQuestionCandidates(table.ledger, table.cardPlaces[id], {
		bands,
		accepts: canAskCollectQuestion,
	});
	return matches.length
		? matches
		: findQuestionCandidates(table.ledger, table.cardPlaces[id], {
				bands,
				accepts: () => true,
			});
}

function readCollectOpening(admission, seats) {
	return (
		admission.opening ?? {
			aims: Object.fromEntries(
				seats.map(({ id }, index) => [id, admission.lists[index]]),
			),
			hands: Object.fromEntries(
				seats.map(({ id }, index) => [
					id,
					admission.recipe.hands[index].map((place) => place.id),
				]),
			),
			stock: admission.recipe.stock.map((place) => place.id),
			places: [...admission.recipe.hands.flat(), ...admission.recipe.stock],
			ledger: admission.ledger,
		}
	);
}

function dealCollect(table, play, admission) {
	const { seats, starter, rules } = table;
	const { aims, hands, stock, places, ledger } = readCollectOpening(
		admission,
		seats,
	);
	const physical = Object.fromEntries(places.map((place) => [place.id, place]));
	const owned = [...Object.values(hands).flat(), ...stock];
	if (
		!hasConservedPlaceCount(owned, places.length) ||
		owned.some((id) => !Object.hasOwn(physical, id)) ||
		seats.some(({ id }) => hands[id].length !== rules.game.handSize)
	)
		throw new Error("Collect opening does not conserve its cards");
	table.collect = { aims };
	table.cardPlaces = physical;
	table.ledger = ledger;
	table.zones = Object.fromEntries(
		Object.entries(hands).map(([id, places]) => [handZone(id), places]),
	);
	table.zones.deck = [...stock];
	table.zones.pile = [];
	const clockwise = orderSeatsFromStarter(
		seats.map(({ id }) => id),
		starter,
	);
	for (const receipt of handReceipts(
		clockwise,
		rules.game.handSize,
		(seat, slot) => hands[seat][slot],
	)) {
		play.emit("cardDealt", { id: receipt.id, seat: receipt.seat });
	}
	for (const seat of clockwise) play.emit("dealt", { seat, ids: hands[seat] });
}

function validateCollect(table, { askable, offer }) {
	const {
		collect: collectPosition,
		question,
		phase,
		rules,
		zones,
		seats,
		turnSeat,
	} = table;
	const seatIds = seats.map(({ id }) => id);
	const { fixedListEntries, handSize } = rules.game;
	const icons = new Set(listCollectIcons(offer.pool));
	const physical = Object.keys(table.cardPlaces);
	const placed = Object.values(zones).flat();
	const countMissingHandCards = (seat) =>
		phase === OWING && seat === turnSeat ? 1 : 0;
	if (
		!collectPosition ||
		Object.keys(collectPosition).length !== COLLECT_STATE_KEYS.length ||
		!Object.hasOwn(collectPosition, "aims") ||
		!collectPosition.aims ||
		!hasConservedPlaceCount(placed, physical.length) ||
		seatIds.some(
			(seat) =>
				!Array.isArray(collectPosition.aims[seat]) ||
				collectPosition.aims[seat].length !== fixedListEntries ||
				collectPosition.aims[seat].some((service) => !icons.has(service)) ||
				zones[handZone(seat)]?.length !==
					handSize - countMissingHandCards(seat) ||
				(rules.game.restrictOpeningHand !== false &&
					findMatchedEntries(table, seat).every(Boolean) &&
					!table.finishingRound?.reached.includes(seat)),
		)
	)
		return false;
	if (
		!calculateCollectDeckCounts(
			rules.game,
			seatIds.map((seat) => collectPosition.aims[seat]),
		).includes(physical.length)
	)
		return false;
	if (phase === CHOOSE)
		return question === null && listPlayActions(table, { askable }).length > 0;
	if (phase === OWING)
		return (
			question === null &&
			table.owed[turnSeat].some((debt) => debt.reason === REFILL)
		);
	return (
		Boolean(question) && zones[handZone(turnSeat)].includes(question.placeId)
	);
}

export const collectGame = Object.freeze({
	id: GAME.collect,
	phases: [CHOOSE, STATE_QUESTION, "shown", JUDGED, OWING],
	endReasons: [LIST_MET, "decks-spent"],
	prepare: prepareCollect,
	deal: dealCollect,
	acceptsQuestion: canAskCollectQuestion,
	sources: listPlayActions,
	questionFor: findCollectQuestionCandidates,
	// a right answer gives the card up and owes the deck's top in its place; a miss keeps the card and burns the deck's top,
	// so the decks run out and the game ends even at a table that never answers right
	hit: (_table, id, seat) => [
		{ kind: "giveUp", card: id, seat },
		{ kind: "owe", seat, reason: REFILL, count: 1 },
	],
	miss: (table) => [{ kind: "discard", card: table.zones.deck[0] }],
	acknowledgeVerdict(table, row, play) {
		const steps = this[row.outcome === VERDICT_RIGHT ? "hit" : "miss"](
			table,
			row.placeId,
			row.seat,
		);
		for (const step of steps) {
			if (step.kind === "giveUp") {
				const hand = handZone(step.seat);
				play.move(step.card, hand, "pile");
				play.emit("shed", {
					id: step.card,
					seat: step.seat,
					count: table.zones[hand].length,
				});
			} else if (step.kind === "owe")
				table.owed[step.seat].push({ reason: step.reason, count: step.count });
			else {
				play.move(step.card, "deck", "pile");
				play.emit("discarded", { id: step.card });
				if (!table.zones.deck.length)
					play.emit("deckEmptied", { decksLeft: countDecksLeft(table) });
			}
		}
	},
	nextSeat: findNextSeat,
	keepsOnRebuild: () => [],
	wins: (table) =>
		[table.turnSeat].filter((seat) =>
			findMatchedEntries(table, seat).every(Boolean),
		),
	rank: (table) =>
		rankSeats(
			table,
			(seat) => findMatchedEntries(table, seat).filter(Boolean).length,
		),
	validate: validateCollect,
});
