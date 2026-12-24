// Fixed terminal positions let review addresses exercise every possible sharing of places.

import { calculateTopRung } from "../../engine/calculate-top-rung.mjs";
import { JOKER_KIND_ID } from "../../consts/deck-vocabulary.mjs";
import {
	END_DECKS_SPENT,
	ZONE_DECK,
	ZONE_PILE,
} from "../../consts/game-vocabulary.mjs";
import {
	buildTableReport,
	formatHandZone,
} from "../../features/table/table.mjs";
import {
	END_OUTCOME,
	END_REVIEW,
	THREE_SEATS,
	listEndOutcomes,
} from "./end-reviews.mjs";

const calculateHighestScore = (table, isEarlyEnd) => {
	let highest;
	if (table.collect) {
		highest = table.collect.aims[table.starter].length - Number(!isEarlyEnd);
	} else {
		if (table.ladder) {
			highest =
				calculateTopRung(table) - table.rules.game.base - Number(!isEarlyEnd);
		} else {
			highest = table.seats.length;
		}
	}
	return highest;
};

const applySeatScores = (table, scores, { isEarlyEnd, winners }) => {
	for (const [index, { id }] of table.seats.entries()) {
		if (table.ladder)
			table.ladder.rungs[id] = scores[index] + table.rules.game.base;
		if (table.lastCard && isEarlyEnd && winners.includes(id)) {
			const hand = table.zones[formatHandZone(id)];
			for (const card of hand) delete table.cardQuestions[card];
			table.zones[ZONE_PILE].push(...hand.splice(0));
		}
		table.answerCounts[id].rightAnswers = scores[index];
	}
};

const buildCollectScoreHands = (table, scores) => {
	const supply = Object.values(table.cardPlaces);
	// a seat that scores n holds the first n services of its list, then cards that fill none of it
	const hands = table.seats.map(({ id }, index) => {
		const list = table.collect.aims[id];
		const hand = [];
		for (let i = 0; i < scores[index]; i++) {
			const slot = supply.findIndex((face) => face.service === list[i]);
			if (slot < 0)
				throw new Error(`Insufficient Collect cards for ${list[i]}`);
			hand.push(supply.splice(slot, 1)[0].id);
		}
		return hand;
	});
	for (const [index, { id }] of table.seats.entries()) {
		const hand = hands[index];
		while (hand.length < table.rules.game.handSize) {
			const slot = supply.findIndex(
				(face) =>
					face.kind !== JOKER_KIND_ID &&
					!table.collect.aims[id].includes(face.service),
			);
			if (slot < 0)
				throw new Error(`Insufficient unmatched Collect cards for ${id}`);
			hand.push(supply.splice(slot, 1)[0].id);
		}
		table.zones[formatHandZone(id)] = hand;
	}
	table.zones[ZONE_DECK] = supply.map(({ id }) => id);
};

const applyCompleteReviewReport = (
	table,
	rule,
	{ cards, early: isEarlyEnd, winners },
) => {
	const seat = table.starter;
	const card = cards.find((candidateCard) =>
		Object.hasOwn(table.ledger.questions, candidateCard.id),
	);
	const earlierMisses = [{ seat, id: card.id, count: 1 }];
	table.answerCounts[seat].missedAnswers = 1;
	table.completedTurns = Object.values(table.answerCounts).reduce(
		(sum, counts) => sum + counts.rightAnswers + counts.missedAnswers,
		0,
	);
	table.finishingRound = isEarlyEnd ? { reached: winners, toPlay: [] } : null;
	table.endReason = isEarlyEnd ? rule.endReasons[0] : END_DECKS_SPENT;
	table.report = buildTableReport({
		tablePosition: { ...table, earlierMisses, results: [] },
		reason: table.endReason,
		game: rule,
		card: (id) => cards.find((candidate) => candidate.id === id),
		usesPlaces: true,
	});
	table.runningSince = null;
};

export const calculateScoreBands = (count, outcome) => {
	const indices = Array.from({ length: count }, (_value, index) => index);
	switch (outcome) {
		case END_OUTCOME.one:
		case END_OUTCOME.oneSeat:
			return indices;
		case END_OUTCOME.allTied:
			return indices.map(() => 0);
		case END_OUTCOME.sharedFirstTwo:
			return indices.map((index) => Math.max(0, index - 1));
		case END_OUTCOME.sharedFirstThree:
			return indices.map((index) => Math.max(0, index - 2));
		case END_OUTCOME.sharedSecond:
			return indices.map((index) => Math.min(1, index));
		default:
			throw new Error(`Unknown end outcome ${outcome}`);
	}
};

export const buildScriptedEnd = (opening, rule, { end, outcome, cards }) => {
	const table = structuredClone(opening);
	if (!listEndOutcomes(table.seats.length).includes(outcome))
		throw new Error(`Unreachable end outcome ${outcome}`);
	const bands = calculateScoreBands(table.seats.length, outcome);
	if (
		table.collect &&
		end === END_REVIEW.decks &&
		outcome === END_OUTCOME.sharedFirstTwo &&
		bands.length > THREE_SEATS
	) {
		[bands[1], bands[2]] = [bands[2], bands[1]];
	}
	const winners = table.seats
		.filter((_value, index) => bands[index] === 0)
		.map(({ id }) => id);
	const isEarlyEnd = end === END_REVIEW.early;
	if (!isEarlyEnd && end !== END_REVIEW.decks)
		throw new Error(`Unknown end reason ${end}`);
	const highest = calculateHighestScore(table, isEarlyEnd);
	const scores = bands.map((band) => highest - band);
	if (table.collect) buildCollectScoreHands(table, scores);
	applySeatScores(table, scores, { isEarlyEnd, winners });
	if (!isEarlyEnd) {
		table.zones[ZONE_PILE].push(...table.zones[ZONE_DECK].splice(0));
		table.rebuilds = table.rules.game.deckCount - 1;
	}
	applyCompleteReviewReport(table, rule, { cards, early: isEarlyEnd, winners });
	return table;
};
