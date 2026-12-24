// Collect finishers place above the rest, and among them their final hands decide, whoever finished first.
import assert from "node:assert/strict";
import { it } from "node:test";
import { game } from "../../../../../fixtures/cloudforest/sheet-table.mjs";
import { collectGame as collect } from "../../../../../../src/cloudforest/features/table/engine/games/game-collect.mjs";
import {
	buildPlaces,
	buildMissedCardRow,
	buildRankedReportRows as rankedReportRows,
	buildSeatRankings,
} from "../../../../../../src/cloudforest/features/table/engine/table-rank.mjs";

it("uses the supplied first place and skips the next place after a tie", () => {
	const rows = [
		{ seat: "bottom", keys: [2] },
		{ seat: "left", keys: [9] },
		{ seat: "top", keys: [9] },
	];
	assert.deepEqual(
		buildPlaces(rows, 3).map(({ seat, place }) => [seat, place]),
		[
			["left", 3],
			["top", 3],
			["bottom", 5],
		],
	);
});

it("gives a seat with no placement priority the same priority as zero", () => {
	assert.deepEqual(
		buildPlaces(
			[
				{ seat: "left", keys: [10], priority: 0 },
				{ seat: "bottom", keys: [1] },
				{ seat: "top", keys: [0], priority: 1 },
			],
			1,
		).map(({ seat }) => seat),
		["top", "left", "bottom"],
	);
});

it("groups seats with equal scores and equal numbers of right answers", () => {
	const seats = [{ id: "bottom" }, { id: "left" }, { id: "top" }];
	const table = {
		seats,
		answerCounts: {
			bottom: { rightAnswers: 2 },
			left: { rightAnswers: 2 },
			top: { rightAnswers: 1 },
		},
		rules: { shared: { firstPlace: 1 } },
	};
	assert.deepEqual(
		buildSeatRankings(table, () => 4),
		[
			{ place: 1, seats: ["bottom", "left"], points: 4 },
			{ place: 3, seats: ["top"], points: 4 },
		],
	);
});

it("keeps the missed question's area, service and evidence in the recap", () => {
	const miss = { id: "card", seat: "left", count: 2 };
	const pointers = ["compute/line", "security/line"];
	const row = buildMissedCardRow(miss, {
		area: "compute",
		service: "s3",
		rests_on: pointers,
	});
	assert.deepEqual(row, {
		...miss,
		reference: { area: "compute", service: "s3", pointers: [...pointers] },
	});
	assert.notEqual(row.reference.pointers, pointers);
});

it("two Collect finishers place above the rest, ordered by their final hands", () => {
	const { table } = game({
		id: "collect",
		seats: 3,
		length: undefined,
		records: undefined,
		seed: undefined,
		options: {
			services: 5,
		},
	});
	const seats = table.seats.map((s) => s.id);
	const standings = [4, 5, 1];
	for (const [index, seat] of seats.entries()) {
		const held = table.zones[`hand:${seat}`];
		for (const [slot, id] of held.entries())
			table.cardPlaces[id] = {
				...table.cardPlaces[id],
				kind: "number",
				service:
					slot < standings[index] ? table.collect.aims[seat][slot] : "neutral",
			};
	}
	table.finishingRound = { reached: seats.slice(0, 2), toPlay: [] };
	assert.deepEqual(collect.rank(table), [
		{ place: 1, seats: [seats[1]], points: 5 },
		{ place: 2, seats: [seats[0]], points: 4 },
		{ place: 3, seats: [seats[2]], points: 1 },
	]);
	const rows = rankedReportRows(table, collect);
	assert.deepEqual(
		rows.map((row) => [row.seat, row.place, row.keys[0]]),
		[
			[seats[1], 1, 5],
			[seats[0], 2, 4],
			[seats[2], 3, 1],
		],
	);
});

it("ranks seats that reach the goal together by right answers and lets equal seats share first place", () => {
	const seats = [{ id: "bottom" }, { id: "left" }, { id: "top" }];
	const table = (rightAnswers) => ({
		seats,
		answerCounts: Object.fromEntries(
			Object.entries(rightAnswers).map(([seat, count]) => [
				seat,
				{ rightAnswers: count },
			]),
		),
		finishingRound: { reached: ["bottom", "left"], toPlay: [] },
		rules: { shared: { firstPlace: 1 } },
	});
	const goalScore = (seat) => (seat === "top" ? 3 : 10);
	assert.deepEqual(
		buildSeatRankings(table({ bottom: 2, left: 5, top: 9 }), goalScore),
		[
			{ place: 1, seats: ["left"], points: 10 },
			{ place: 2, seats: ["bottom"], points: 10 },
			{ place: 3, seats: ["top"], points: 3 },
		],
	);
	assert.deepEqual(
		buildSeatRankings(table({ bottom: 4, left: 4, top: 9 }), goalScore),
		[
			{ place: 1, seats: ["bottom", "left"], points: 10 },
			{ place: 3, seats: ["top"], points: 3 },
		],
	);
});
