// Count accepted attempts by the seat recorded in each verdict.
import { VERDICT_RIGHT } from "../../../../consts/game-vocabulary.mjs";
import { applyQuestionVerdict } from "./question-ledger.mjs";

export function buildSeatAnswerCounts(seats, results) {
	const counts = Object.fromEntries(
		seats.map(({ id }) => [id, { rightAnswers: 0, missedAnswers: 0 }]),
	);
	for (const { seat, outcome } of results)
		counts[seat][
			outcome === VERDICT_RIGHT ? "rightAnswers" : "missedAnswers"
		]++;
	return counts;
}

export function buildMergedMisses(earlier, results) {
	const formatMissKey = (seat, id) => JSON.stringify([seat, id]);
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
}

export function applyRetainedOpenedPass(tablePosition, opened, game) {
	const dropped = opened.ledger.discarded - tablePosition.ledger.discarded;
	const retired = tablePosition.results.splice(0, dropped);
	game.applyRetainedVerdictTotals?.(tablePosition, retired);
	if (dropped)
		tablePosition.earlierMisses = buildMergedMisses(
			tablePosition.earlierMisses,
			retired,
		);
	for (const { seat, outcome } of retired) {
		const summary = tablePosition.earlierAnswers[seat];
		summary[outcome === VERDICT_RIGHT ? "rightAnswers" : "missedAnswers"]++;
	}
	tablePosition.ledger = opened.ledger;
}

export function applyAcceptedResults(tablePosition, accepted, usesPlaces) {
	tablePosition.results.push(...accepted);
	if (usesPlaces)
		tablePosition.ledger = applyQuestionVerdict(
			tablePosition.ledger,
			accepted[0].outcome,
		);
	for (const { seat, outcome } of accepted) {
		tablePosition.answerCounts[seat][
			outcome === VERDICT_RIGHT ? "rightAnswers" : "missedAnswers"
		]++;
	}
}

export function hasValidAnswerCounts(seats, results, counts) {
	const expected = buildSeatAnswerCounts(seats, results);
	return (
		Boolean(counts) &&
		Object.keys(counts).length === seats.length &&
		seats.every(
			({ id }) =>
				Object.keys(counts[id] ?? {}).length ===
					Object.keys(expected[id]).length &&
				counts[id].rightAnswers === expected[id].rightAnswers &&
				counts[id].missedAnswers === expected[id].missedAnswers,
		)
	);
}
