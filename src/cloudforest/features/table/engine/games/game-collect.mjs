// Collect: a seat plays a card it does not need from its hand and answers it. A right answer sends the card to the pile and
// the seat takes the deck's top in its place; a wrong or late one leaves the card in the hand, to be asked again with
// another question. A seat finishes when its hand fills its list of services; a joker fills any one missing entry.

import { JOKER_KIND_ID } from "../../../../consts/deck-vocabulary.mjs";
import {
	ACTION_PLAY,
	END_DECKS_SPENT,
	END_LIST_MET,
	EVENT_CARD_DEALT,
	EVENT_DEALT,
	EVENT_DISCARDED,
	EVENT_SHED,
	GAME,
	VERDICT_RIGHT,
	ZONE_DECK,
	ZONE_PILE,
} from "../../../../consts/game-vocabulary.mjs";
import { DEBT_REFILL } from "../../consts/table-vocabulary.mjs";
import { applyEmptyDeckEvent } from "../deck/card-deck.mjs";
import { buildHandReceipts } from "../deck/random-draws.mjs";
import {
	findClockwiseSeat,
	formatHandZone,
	listSeatsFromStarter,
} from "../hands.mjs";
import { findQuestionCandidates } from "../questions/question-ledger.mjs";
import { buildSeatRankings } from "../table-rank.mjs";
import { buildCollectSupply } from "./collect-supply.mjs";

const findNextSeat = (tablePosition, seat = tablePosition.turnSeat) =>
	findClockwiseSeat(tablePosition, seat, tablePosition.rules.shared.turnStep);

// A card asks about another service in the selected areas; where none is free, any free question at its height will do,
// so a hand is never left without a card to play.
const isCollectQuestionAskable = (question, place) =>
	place.service === undefined || question.service !== place.service;

const findCollectQuestionCandidates = (tablePosition, id, bands) => {
	const matches = findQuestionCandidates(
		tablePosition.ledger,
		tablePosition.cardPlaces[id],
		{
			bands,
			accepts: isCollectQuestionAskable,
		},
	);
	return matches.length
		? matches
		: findQuestionCandidates(
				tablePosition.ledger,
				tablePosition.cardPlaces[id],
				{
					bands,
					accepts: () => true,
				},
			);
};

const readCollectOpening = (admission, seats) => {
	return {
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
	};
};

const dealCollect = (tablePosition, play, admission) => {
	const { seats, starter, rules } = tablePosition;
	const { aims, hands, stock, places, ledger } = readCollectOpening(
		admission,
		seats,
	);
	const physical = Object.fromEntries(places.map((place) => [place.id, place]));
	tablePosition.collect = { aims };
	tablePosition.cardPlaces = physical;
	tablePosition.ledger = ledger;
	tablePosition.zones = Object.fromEntries(
		Object.entries(hands).map(([id, handPlaces]) => [
			formatHandZone(id),
			handPlaces,
		]),
	);
	tablePosition.zones[ZONE_DECK] = [...stock];
	tablePosition.zones[ZONE_PILE] = [];
	const clockwise = listSeatsFromStarter(
		seats.map(({ id }) => id),
		starter,
	);
	for (const receipt of buildHandReceipts(
		clockwise,
		rules.game.handSize,
		(seat, slot) => hands[seat][slot],
	)) {
		play.applyEvent(EVENT_CARD_DEALT, { id: receipt.id, seat: receipt.seat });
	}
	for (const seat of clockwise)
		play.applyEvent(EVENT_DEALT, { seat, ids: hands[seat] });
};

export const calculateCollectProgress = (entries, places) => {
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
};

const findMatchedEntries = (tablePosition, seat) => {
	return calculateCollectProgress(
		tablePosition.collect.aims[seat],
		tablePosition.zones[formatHandZone(seat)].map(
			(id) => tablePosition.cardPlaces[id],
		),
	);
};

// Giving up a card requires an available question at its height.
const listPlayActions = (tablePosition, { askable }) => {
	const seat = tablePosition.turnSeat;
	const hand = tablePosition.zones[formatHandZone(seat)];
	const entries = tablePosition.collect.aims[seat];
	const filled = findMatchedEntries(tablePosition, seat).filter(Boolean).length;
	return hand
		.filter(
			(id) =>
				askable(id) &&
				calculateCollectProgress(
					entries,
					hand
						.filter((held) => held !== id)
						.map((held) => tablePosition.cardPlaces[held]),
				).filter(Boolean).length === filled,
		)
		.map((id) => ({ type: ACTION_PLAY, seat, id }));
};

export const collectGame = Object.freeze({
	id: GAME.collect,
	endReasons: [END_LIST_MET, END_DECKS_SPENT],
	prepare: buildCollectSupply,
	deal: dealCollect,
	acceptsQuestion: isCollectQuestionAskable,
	sources: listPlayActions,
	questionFor: findCollectQuestionCandidates,
	// a right answer gives the card up and owes the deck's top in its place; a miss keeps the card and burns the deck's top,
	// so the decks run out and the game ends even at a table that never answers right
	hit: (_table, id, seat) => [
		{ kind: "giveUp", card: id, seat },
		{ kind: "owe", seat, reason: DEBT_REFILL, count: 1 },
	],
	miss: (tablePosition) => [
		{ kind: "discard", card: tablePosition.zones[ZONE_DECK][0] },
	],
	applyVerdictAcknowledgement(tablePosition, row, play) {
		const steps = this[row.outcome === VERDICT_RIGHT ? "hit" : "miss"](
			tablePosition,
			row.placeId,
			row.seat,
		);
		for (const step of steps) {
			if (step.kind === "giveUp") {
				const hand = formatHandZone(step.seat);
				play.applyCardMove({ id: step.card, from: hand, to: ZONE_PILE });
				play.applyEvent(EVENT_SHED, {
					id: step.card,
					seat: step.seat,
					count: tablePosition.zones[hand].length,
				});
			} else if (step.kind === "owe")
				tablePosition.owed[step.seat].push({
					reason: step.reason,
					count: step.count,
				});
			else {
				play.applyCardMove({ id: step.card, from: ZONE_DECK, to: ZONE_PILE });
				play.applyEvent(EVENT_DISCARDED, { id: step.card });
				applyEmptyDeckEvent(tablePosition, play);
			}
		}
	},
	nextSeat: findNextSeat,
	keepsOnRebuild: () => [],
	wins: (tablePosition) =>
		[tablePosition.turnSeat].filter((seat) =>
			findMatchedEntries(tablePosition, seat).every(Boolean),
		),
	rank: (tablePosition) =>
		buildSeatRankings(
			tablePosition,
			(seat) => findMatchedEntries(tablePosition, seat).filter(Boolean).length,
		),
});

export const buildCollectStandings = (tablePosition) => {
	const { aims } = tablePosition.collect;
	return tablePosition.seats.map(({ id: seat }) => {
		const matched = findMatchedEntries(tablePosition, seat);
		return {
			seat,
			keys: [matched.filter(Boolean).length],
			aimEntries: aims[seat],
			matchedEntries: matched,
		};
	});
};
