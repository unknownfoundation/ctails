// Seats that reached the goal place above the rest, whoever reached it first. Inside each part, a higher score places higher and
// more right answers break an equal score; seats equal on both share a place, and the next place skips them.
import { RIGHT_VERDICT } from "./questions/question-ledger.mjs";
import { mergeMisses } from "./questions/answer-counts.mjs";
function rankKeys(left, right) {
	const priority = (right.priority ?? 0) - (left.priority ?? 0);
	if (priority) return priority;
	for (const [i, value] of left.keys.entries())
		if (value !== right.keys[i]) return right.keys[i] - value;
	return 0;
}

export function assignPlaces(rows, firstPlace) {
	const sorted = [...rows].sort(rankKeys);
	let place = firstPlace;
	return sorted.map((row, i) => {
		if (i && rankKeys(sorted[i - 1], row) !== 0) place = i + firstPlace;
		return { ...row, place };
	});
}

export function rankSeats(table, score) {
	const reached = table.finishingRound?.reached ?? [];
	const remaining = table.seats
		.map(({ id }) => id)
		.filter((id) => !reached.includes(id));
	const rows = [...reached, ...remaining].map((seat) => ({
		seat,
		priority: Number(reached.includes(seat)),
		keys: [score(seat), table.answerCounts[seat].rightAnswers],
	}));
	const groups = [];
	for (const { seat, place, keys } of assignPlaces(
		rows,
		table.rules.shared.firstPlace,
	)) {
		if (groups.at(-1)?.place === place) groups.at(-1).seats.push(seat);
		else groups.push({ place, seats: [seat], points: keys[0] });
	}
	return groups;
}

export function buildMissedCardRow(miss, card) {
	return {
		...miss,
		reference: {
			area: card.area,
			service: card.service,
			pointers: [...card.rests_on],
		},
	};
}

export function buildTableReport(
	table,
	reason,
	game,
	card,
	usesPlaces,
	firstPlace,
) {
	const misses = usesPlaces
		? mergeMisses(table.earlierMisses, table.results)
		: table.results.filter((row) => row.outcome !== RIGHT_VERDICT);
	const standings = usesPlaces
		? buildRankedReportRows(table, game)
		: assignPlaces(game.standings(table), firstPlace).map((row) => ({
				...row,
				...table.answerCounts[row.seat],
				turnMs: table.seatTimes[row.seat],
			}));
	return {
		reason,
		completedTurns: table.completedTurns,
		activeMs: table.activeMs,
		places: standings,
		misses: misses.map((miss) => buildMissedCardRow(miss, card(miss.id))),
	};
}

export function buildRankedReportRows(table, rule) {
	const places = rule.rank(table);
	// The finishing round sets placement priority. Display each seat’s score without that priority.
	const finalScores = table.finishingRound
		? rule.rank({ ...table, finishingRound: null })
		: places;
	const scores = new Map(
		finalScores.flatMap(({ seats, points }) =>
			seats.map((seat) => [seat, points]),
		),
	);
	return places.flatMap(({ place, seats }) =>
		seats.map((seat) => ({
			seat,
			place,
			keys: [scores.get(seat)],
			...table.answerCounts[seat],
			turnMs: table.seatTimes[seat],
		})),
	);
}
