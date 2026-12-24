// Fixed terminal positions let review addresses exercise every possible sharing of places.
import { END_DECKS_SPENT } from "../../consts/game-vocabulary.mjs";
import { listEndOutcomes, FOUR_SEATS } from "./end-reviews.mjs";
import { JOKER_KIND_ID } from "../../engine/deck/deck-vocabulary.mjs";
import {
	buildMissedCardRow,
	buildRankedReportRows,
	formatHandZone,
} from "../../features/table/table.mjs";

export function calculateScoreBands(count, outcome) {
	const indices = Array.from({ length: count }, (_value, index) => index);
	switch (outcome) {
		case "one":
		case "one-seat":
			return indices;
		case "all-tied":
			return indices.map(() => 0);
		case "shared-first-2":
			return indices.map((index) => Math.max(0, index - 1));
		case "shared-first-3":
			return indices.map((index) => Math.max(0, index - 2));
		case "shared-second":
			return indices.map((index) => Math.min(1, index));
		default:
			throw new Error(`Unknown end outcome ${outcome}`);
	}
}

function calculateHighestScore(table, isEarlyEnd) {
	let highest;
	if (table.collect) {
		highest = table.rules.game.fixedListEntries - Number(!isEarlyEnd);
	} else {
		if (table.ladder) {
			highest = table.height - Number(!isEarlyEnd);
		} else {
			highest = table.seats.length;
		}
	}
	return highest;
}

export function buildScriptedEnd(opening, rule, { end, outcome, cards }) {
	const table = structuredClone(opening);
	if (!listEndOutcomes(table.seats.length).includes(outcome))
		throw new Error(`Unreachable end outcome ${outcome}`);
	const bands = calculateScoreBands(table.seats.length, outcome);
	if (
		table.collect &&
		end === "decks" &&
		outcome === "shared-first-2" &&
		bands.length === FOUR_SEATS
	) {
		[bands[1], bands[2]] = [bands[2], bands[1]];
	}
	const winners = table.seats
		.filter((_value, index) => bands[index] === 0)
		.map(({ id }) => id);
	const isEarlyEnd = end === "early";
	if (!isEarlyEnd && end !== "decks")
		throw new Error(`Unknown end reason ${end}`);
	const highest = calculateHighestScore(table, isEarlyEnd);
	const scores = bands.map((band) => highest - band);
	if (table.collect) buildCollectScoreHands(table, scores);
	applySeatScores(table, scores, { isEarlyEnd, winners });
	if (!isEarlyEnd) {
		table.zones.pile.push(...table.zones.deck.splice(0));
		table.rebuilds = table.rules.game.deckRebuildLimit - 1;
	}
	applyCompleteReviewReport(table, rule, { cards, early: isEarlyEnd, winners });
	return table;
}

function applySeatScores(table, scores, { isEarlyEnd, winners }) {
	for (const [index, { id }] of table.seats.entries()) {
		if (table.ladder)
			table.ladder.rungs[id] = scores[index] + table.rules.game.base;
		if (table.lastCard && isEarlyEnd && winners.includes(id)) {
			const hand = table.zones[formatHandZone(id)];
			for (const card of hand) delete table.cardQuestions[card];
			table.zones.pile.push(...hand.splice(0));
		}
		table.answerCounts[id].rightAnswers = scores[index];
	}
}

function buildCollectScoreHands(table, scores) {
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
	table.zones.deck = supply.map(({ id }) => id);
}

function applyCompleteReviewReport(
	table,
	rule,
	{ cards, early: isEarlyEnd, winners },
) {
	const seat = table.starter;
	const card = cards.find((candidateCard) =>
		Object.hasOwn(table.ledger.questions, candidateCard.id),
	);
	const misses = [buildMissedCardRow({ seat, id: card.id, count: 1 }, card)];
	table.answerCounts[seat].missedAnswers = 1;
	table.completedTurns = Object.values(table.answerCounts).reduce(
		(sum, counts) => sum + counts.rightAnswers + counts.missedAnswers,
		0,
	);
	table.finishingRound = isEarlyEnd ? { reached: winners, toPlay: [] } : null;
	table.endReason = isEarlyEnd ? rule.endReasons[0] : END_DECKS_SPENT;
	table.report = {
		reason: table.endReason,
		completedTurns: table.completedTurns,
		activeMs: table.activeMs,
		misses,
		places: buildRankedReportRows(table, rule),
	};
	table.runningSince = null;
}
