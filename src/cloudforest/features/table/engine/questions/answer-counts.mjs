// Count accepted attempts by the seat recorded in each verdict.
import { VERDICT_RIGHT } from "../../../../consts/game-vocabulary.mjs";
import { applyQuestionVerdict } from "./question-ledger.mjs";

const resolveAnswerCounter = (outcome) =>
	outcome === VERDICT_RIGHT ? "rightAnswers" : "missedAnswers";

const formatMissKey = (seat, id) => JSON.stringify([seat, id]);

export const buildSeatAnswerCounts = (seats, results) => {
	const counts = Object.fromEntries(
		seats.map(({ id }) => [id, { rightAnswers: 0, missedAnswers: 0 }]),
	);
	for (const { seat, outcome } of results)
		counts[seat][resolveAnswerCounter(outcome)]++;
	return counts;
};

export const buildMergedMisses = (earlier, results) => {
	const misses = new Map(
		earlier.map(({ seat, id, count }) => [
			formatMissKey(seat, id),
			{ seat, id, count },
		]),
	);
	for (const { seat, id, outcome } of results) {
		if (outcome === VERDICT_RIGHT) continue;
		const key = formatMissKey(seat, id);
		const previous = misses.get(key);
		if (previous) previous.count++;
		else misses.set(key, { seat, id, count: 1 });
	}
	return [...misses.values()];
};

export const applyRetainedOpenedPass = (tablePosition, opened) => {
	const dropped = opened.ledger.discarded - tablePosition.ledger.discarded;
	const retired = tablePosition.results.splice(0, dropped);
	if (dropped)
		tablePosition.earlierMisses = buildMergedMisses(
			tablePosition.earlierMisses,
			retired,
		);
	tablePosition.ledger = opened.ledger;
};

export const applyAcceptedResults = (tablePosition, accepted, usesPlaces) => {
	tablePosition.results.push(...accepted);
	if (usesPlaces)
		tablePosition.ledger = applyQuestionVerdict(
			tablePosition.ledger,
			accepted[0].outcome,
		);
	for (const { seat, outcome } of accepted) {
		tablePosition.answerCounts[seat][resolveAnswerCounter(outcome)]++;
	}
};
