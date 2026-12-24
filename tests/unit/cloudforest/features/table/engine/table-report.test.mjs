import assert from "node:assert/strict";
import { it } from "node:test";
import { buildTableReport } from "../../../../../../src/cloudforest/features/table/engine/table-report.mjs";

const counts = {
	bottom: { rightAnswers: 1, missedAnswers: 2 },
	left: { rightAnswers: 2, missedAnswers: 1 },
};

const card = (id) => ({
	area: "compute",
	service: id,
	rests_on: [`${id}/proof`],
});

const miss = { id: "miss", seat: "bottom", outcome: "wrong" };

const table = {
	earlierMisses: [],
	results: [{ id: "right", seat: "bottom", outcome: "right" }, miss],
	completedTurns: 3,
	activeMs: 5250,
	answerCounts: counts,
	seatTimes: { bottom: 3750, left: 1500 },
	rules: { shared: { firstPlace: 1 } },
};

it("reports Flash standings and misses with the original question evidence", () => {
	const game = {
		standings: () => [
			{ seat: "bottom", keys: [3] },
			{ seat: "left", keys: [5] },
		],
	};
	assert.deepEqual(
		buildTableReport({
			tablePosition: table,
			reason: "board-empty",
			game,
			card,
			usesPlaces: false,
		}),
		{
			reason: "board-empty",
			completedTurns: 3,
			activeMs: 5250,
			places: [
				{ seat: "left", keys: [5], place: 1, ...counts.left, turnMs: 1500 },
				{ seat: "bottom", keys: [3], place: 2, ...counts.bottom, turnMs: 3750 },
			],
			misses: [
				{
					...miss,
					reference: {
						area: "compute",
						service: "miss",
						pointers: ["miss/proof"],
					},
				},
			],
		},
	);
});

it("reports retained misses and the ranking of a physical-card game", () => {
	const game = {
		rank: () => [
			{ place: 1, seats: ["bottom"], points: 2 },
			{ place: 2, seats: ["left"], points: 5 },
		],
	};
	const previous = { id: "earlier", seat: "left", count: 2 };
	assert.deepEqual(
		buildTableReport({
			tablePosition: { ...table, earlierMisses: [previous] },
			reason: "goal",
			game,
			card,
			usesPlaces: true,
		}),
		{
			reason: "goal",
			completedTurns: 3,
			activeMs: 5250,
			places: [
				{ seat: "bottom", keys: [2], place: 1, ...counts.bottom, turnMs: 3750 },
				{ seat: "left", keys: [5], place: 2, ...counts.left, turnMs: 1500 },
			],
			misses: [
				{
					...previous,
					reference: {
						area: "compute",
						service: "earlier",
						pointers: ["earlier/proof"],
					},
				},
				{
					id: miss.id,
					seat: miss.seat,
					count: 1,
					reference: {
						area: "compute",
						service: "miss",
						pointers: ["miss/proof"],
					},
				},
			],
		},
	);
});
