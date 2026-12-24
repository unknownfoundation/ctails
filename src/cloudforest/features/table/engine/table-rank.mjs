// Seats that reached the goal place above the rest, whoever reached it first. Inside each part, a higher score places higher and
// more right answers break an equal score; seats equal on both share a place, and the next place skips them.
const compareRankKeys = (left, right) => {
	const priority = (right.priority ?? 0) - (left.priority ?? 0);
	if (priority) return priority;
	for (const [i, value] of left.keys.entries())
		if (value !== right.keys[i]) return right.keys[i] - value;
	return 0;
};

export const buildPlaces = (rows, firstPlace) => {
	const sorted = [...rows].sort(compareRankKeys);
	let place = firstPlace;
	return sorted.map((row, i) => {
		if (i && compareRankKeys(sorted[i - 1], row) !== 0) place = i + firstPlace;
		return { ...row, place };
	});
};

export const buildSeatRankings = (tablePosition, score) => {
	const reached = tablePosition.finishingRound?.reached ?? [];
	const remaining = tablePosition.seats
		.map(({ id }) => id)
		.filter((id) => !reached.includes(id));
	const rows = [...reached, ...remaining].map((seat) => ({
		seat,
		priority: Number(reached.includes(seat)),
		keys: [score(seat), tablePosition.answerCounts[seat].rightAnswers],
	}));
	const groups = [];
	for (const { seat, place, keys } of buildPlaces(
		rows,
		tablePosition.rules.shared.firstPlace,
	)) {
		if (groups.at(-1)?.place === place) groups.at(-1).seats.push(seat);
		else groups.push({ place, seats: [seat], points: keys[0] });
	}
	return groups;
};

export const buildMissedCardRow = (miss, card) => {
	return {
		...miss,
		reference: {
			area: card.area,
			service: card.service,
			pointers: [...card.rests_on],
		},
	};
};

export const buildRankedReportRows = (tablePosition, rule) => {
	const places = rule.rank(tablePosition);
	// The finishing round sets placement priority. Display each seat’s score without that priority.
	const finalScores = tablePosition.finishingRound
		? rule.rank({ ...tablePosition, finishingRound: null })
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
			...tablePosition.answerCounts[seat],
			turnMs: tablePosition.seatTimes[seat],
		})),
	);
};

export const buildTableStandings = (tablePosition, rule) => {
	return rule.rank
		? buildRankedReportRows(tablePosition, rule)
		: buildPlaces(
				rule.standings(tablePosition),
				tablePosition.rules.shared.firstPlace,
			);
};
