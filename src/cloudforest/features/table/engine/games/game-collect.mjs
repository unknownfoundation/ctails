// Collect: a seat plays a card it does not need from its hand and answers it. A right answer sends the card to the pile and
// the seat takes the deck's top in its place; a wrong or late one leaves the card in the hand, to be asked again with
// another question. A seat finishes when its hand fills its list of services; a joker fills any one missing entry.
import {
	STATE_QUESTION,
	VERDICT_RIGHT,
	GAME,
	PHASE_SHOWN,
	PHASE_READY,
	PHASE_JUDGED,
	PHASE_OWING,
	EVENT_DECK_EMPTIED,
	END_DECKS_SPENT,
	ACTION_PLAY,
} from "../../../../consts/game-vocabulary.mjs";
import { countDecksLeft } from "../deck/card-deck.mjs";
import { hasConservedPlaceCount } from "../deck/card-places.mjs";
import { JOKER_KIND_ID } from "../../../../engine/deck/deck-vocabulary.mjs";
import { buildHandReceipts } from "../deck/random-draws.mjs";
import {
	listCollectIcons,
	calculateCollectDeckCounts,
} from "../../../../engine/collect-opening-supply.mjs";
import { buildCollectSupply } from "./collect-supply.mjs";
import {
	findClockwiseSeat,
	formatHandZone,
	listSeatsFromStarter,
} from "../hands.mjs";
import { findQuestionCandidates } from "../questions/question-ledger.mjs";
import { buildSeatRankings } from "../table-rank.mjs";

const collectStateKeys = ["aims"];
const LIST_MET = "list-met";
const REFILL = "refill";

const findNextSeat = (table, seat = table.turnSeat) =>
	findClockwiseSeat(table, seat, table.rules.shared.starterAdvance);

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
const isCollectQuestionAskable = (question, place) =>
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
		table.zones[formatHandZone(seat)].map((id) => table.cardPlaces[id]),
	);
}

// Giving up a card requires an available question at its height.
function listPlayActions(table, { askable }) {
	const seat = table.turnSeat;
	return table.zones[formatHandZone(seat)]
		.filter(askable)
		.map((id) => ({ type: ACTION_PLAY, seat, id }));
}

function findCollectQuestionCandidates(table, id, bands) {
	const matches = findQuestionCandidates(table.ledger, table.cardPlaces[id], {
		bands,
		accepts: isCollectQuestionAskable,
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
		Object.entries(hands).map(([id, handPlaces]) => [
			formatHandZone(id),
			handPlaces,
		]),
	);
	table.zones.deck = [...stock];
	table.zones.pile = [];
	const clockwise = listSeatsFromStarter(
		seats.map(({ id }) => id),
		starter,
	);
	for (const receipt of buildHandReceipts(
		clockwise,
		rules.game.handSize,
		(seat, slot) => hands[seat][slot],
	)) {
		play.applyEvent("cardDealt", { id: receipt.id, seat: receipt.seat });
	}
	for (const seat of clockwise)
		play.applyEvent("dealt", { seat, ids: hands[seat] });
}

function isCollectPositionValid(table, { askable, offer }) {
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
		phase === PHASE_OWING && seat === turnSeat ? 1 : 0;
	if (
		!collectPosition ||
		Object.keys(collectPosition).length !== collectStateKeys.length ||
		!Object.hasOwn(collectPosition, "aims") ||
		!collectPosition.aims ||
		!hasConservedPlaceCount(placed, physical.length) ||
		seatIds.some(
			(seat) =>
				!Array.isArray(collectPosition.aims[seat]) ||
				collectPosition.aims[seat].length !== fixedListEntries ||
				collectPosition.aims[seat].some((service) => !icons.has(service)) ||
				zones[formatHandZone(seat)]?.length !==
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
	if (phase === PHASE_READY)
		return question === null && listPlayActions(table, { askable }).length > 0;
	if (phase === PHASE_OWING)
		return (
			question === null &&
			table.owed[turnSeat].some((debt) => debt.reason === REFILL)
		);
	return (
		Boolean(question) &&
		zones[formatHandZone(turnSeat)].includes(question.placeId)
	);
}

export const collectGame = Object.freeze({
	id: GAME.collect,
	phases: [PHASE_READY, STATE_QUESTION, PHASE_SHOWN, PHASE_JUDGED, PHASE_OWING],
	endReasons: [LIST_MET, END_DECKS_SPENT],
	prepare: buildCollectSupply,
	deal: dealCollect,
	acceptsQuestion: isCollectQuestionAskable,
	sources: listPlayActions,
	questionFor: findCollectQuestionCandidates,
	// a right answer gives the card up and owes the deck's top in its place; a miss keeps the card and burns the deck's top,
	// so the decks run out and the game ends even at a table that never answers right
	hit: (_table, id, seat) => [
		{ kind: "giveUp", card: id, seat },
		{ kind: "owe", seat, reason: REFILL, count: 1 },
	],
	miss: (table) => [{ kind: "discard", card: table.zones.deck[0] }],
	applyVerdictAcknowledgement(table, row, play) {
		const steps = this[row.outcome === VERDICT_RIGHT ? "hit" : "miss"](
			table,
			row.placeId,
			row.seat,
		);
		for (const step of steps) {
			if (step.kind === "giveUp") {
				const hand = formatHandZone(step.seat);
				play.applyCardMove({ id: step.card, from: hand, to: "pile" });
				play.applyEvent("shed", {
					id: step.card,
					seat: step.seat,
					count: table.zones[hand].length,
				});
			} else if (step.kind === "owe")
				table.owed[step.seat].push({ reason: step.reason, count: step.count });
			else {
				play.applyCardMove({ id: step.card, from: "deck", to: "pile" });
				play.applyEvent("discarded", { id: step.card });
				if (!table.zones.deck.length)
					play.applyEvent(EVENT_DECK_EMPTIED, {
						decksLeft: countDecksLeft(table),
					});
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
		buildSeatRankings(
			table,
			(seat) => findMatchedEntries(table, seat).filter(Boolean).length,
		),
	isGamePositionValid: isCollectPositionValid,
});
