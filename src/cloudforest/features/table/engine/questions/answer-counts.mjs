// Count accepted attempts by the seat recorded in each verdict.
import { VERDICT_RIGHT } from "../../../../consts/game-vocabulary.mjs";
import { recordQuestionVerdict } from "./question-ledger.mjs";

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

export function mergeMisses(earlier, results) {
	const keyOf = (seat, id) => JSON.stringify([seat, id]);
	const misses = new Map(
		earlier.map(({ seat, id, count }) => [
			keyOf(seat, id),
			{ seat, id, count },
		]),
	);
	for (const { seat, id, outcome } of results) {
		if (outcome === VERDICT_RIGHT) continue;
		const key = keyOf(seat, id);
		const previous = misses.get(key);
		if (previous) previous.count++;
		else misses.set(key, { seat, id, count: 1 });
	}
	return [...misses.values()];
}

export function retainOpenedPass(t, opened, game) {
	const dropped = opened.ledger.discarded - t.ledger.discarded;
	const retired = t.results.splice(0, dropped);
	game.retainVerdictTotals?.(t, retired);
	if (dropped) t.earlierMisses = mergeMisses(t.earlierMisses, retired);
	for (const { seat, outcome } of retired) {
		const summary = t.earlierAnswers[seat];
		summary[outcome === VERDICT_RIGHT ? "rightAnswers" : "missedAnswers"]++;
	}
	t.ledger = opened.ledger;
}

export function recordAcceptedResults(t, accepted, usesPlaces) {
	t.results.push(...accepted);
	if (usesPlaces)
		t.ledger = recordQuestionVerdict(t.ledger, accepted[0].outcome);
	for (const { seat, outcome } of accepted) {
		t.answerCounts[seat][
			outcome === VERDICT_RIGHT ? "rightAnswers" : "missedAnswers"
		]++;
	}
}

export function areAnswerCountsValid(seats, results, counts) {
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
