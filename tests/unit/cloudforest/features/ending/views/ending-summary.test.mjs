// Compare the ending’s displayed values with the five rule sheets.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildSeatAnswerCounts as countSeatAnswers } from "../../../../../../src/cloudforest/features/table/engine/questions/answer-counts.mjs";
import { readEnding } from "../../../../../../src/cloudforest/features/ending/views/ending-summary.mjs";

const seats = ["owl", "hare", "bear", "fox"].map((id) => ({
	id,
	animals: [id],
}));
const names = Object.fromEntries(seats.map(({ id }) => [id, id.toUpperCase()]));
const right = (seat) => ({ seat, outcome: "right" });
const miss = (id, seat, outcome = "wrong") => ({ id, seat, outcome });

describe("Forest ending", () => {
	for (const [game, unit, keys, places] of [
		["last-card", "rightAnswers", [[3], [2], [1], [1]], [1, 2, 3, 3]],
		[
			"collect",
			"collect",
			[
				[2, 3],
				[2, 2],
				[1, 1],
				[1, 1],
			],
			[1, 2, 3, 3],
		],
		["ladder", "rung", [[1], [1], [0], [0]], [1, 1, 3, 3]],
		["flash", "points", [[40], [40], [10], [10]], [1, 1, 3, 3]],
	]) {
		it(
			game +
				" keeps the engine places, game unit and each seat’s own right count",
			() => {
				const misses = [
					miss("first", "hare"),
					miss("late", "owl", "late"),
					miss("last", "fox"),
				];
				const table = {
					game,
					seats,
					rules: { shared: { firstPlace: 1 } },
					report: {
						reason: "length",
						places: seats.map(({ id }, index) => ({
							seat: id,
							keys: keys[index],
							place: places[index],
						})),
						misses,
					},
					results: [
						right("owl"),
						misses[0],
						right("hare"),
						right("owl"),
						misses[1],
						right("bear"),
						right("hare"),
						right("owl"),
						right("fox"),
						misses[2],
					],
				};
				const ending = readEnding(
					{ ...table, answerCounts: countSeatAnswers(seats, table.results) },
					names,
				);
				assert.equal(ending.unit, unit);
				assert.deepEqual(ending.groups[0].slots, places[1] === 1 ? [] : [3]);
				assert.equal(
					ending.heading.key,
					places[1] === 1 ? "end.twoWinners" : "end.winner",
				);
				assert.deepEqual(
					ending.groups.flatMap((group) =>
						group.seats.map((seat) => [
							group.place,
							seat.name,
							seat.animal,
							seat.score,
							seat.right,
						]),
					),
					places.map((place, index) => [
						place,
						names[seats[index].id],
						seats[index].id,
						keys[index][0],
						[3, 2, 1, 1][index],
					]),
				);
				assert.deepEqual(
					ending.winners,
					places[1] === 1 ? ["OWL", "HARE"] : ["OWL"],
				);
				assert.deepEqual(
					ending.misses.map(({ id, name }) => [id, name]),
					[
						["first", "HARE"],
						["late", "OWL"],
						["last", "FOX"],
					],
				);
			},
		);
	}

	it("stands the podium of one to four seats, a lone winner first, centred in its grid", () => {
		for (let count = 1; count <= 4; count++)
			for (const places of [
				[1, 2, 3, 4],
				[1, 2, 3, 3],
				[1, 2, 2, 2],
			].map((row) => row.slice(0, count))) {
				if (count > 1 && places.every((place) => place === 1)) continue;
				const seated = seats.slice(0, count);
				const ending = readEnding(
					{
						game: "last-card",
						seats: seated,
						rules: { shared: { firstPlace: 1 } },
						results: [],
						answerCounts: countSeatAnswers(seated, []),
						report: {
							reason: "length",
							places: seated.map(({ id }, index) => ({
								seat: id,
								place: places[index],
								keys: [count - index],
							})),
							misses: [],
						},
					},
					names,
				);
				const slots = ending.groups.flatMap((group) => group.slots);
				const label = count + " seats, places " + places.join(",");
				assert.equal(slots.length, count, label);
				assert.ok(
					slots.every((slot) => slot >= 1 && slot <= ending.awardColumns),
					label,
				);
				assert.equal(
					(Math.min(...slots) + Math.max(...slots)) / 2,
					(1 + ending.awardColumns) / 2,
					label,
				);
				assert.equal(ending.groups[0].slots[0], 3, label);
			}
	});

	it("a single seat has a score without a winner or place badge", () => {
		const ending = readEnding(
			{
				game: "ladder",
				seats: [seats[0]],
				rules: { shared: { firstPlace: 1 } },
				results: [],
				answerCounts: countSeatAnswers([seats[0]], []),
				report: {
					reason: "length",
					places: [{ seat: "owl", place: 1, keys: [0] }],
					misses: [],
				},
			},
			names,
		);
		assert.deepEqual(ending.winners, []);
		assert.equal(ending.groups[0].badge, false);
		assert.deepEqual(ending.heading, { key: "end.solo", fields: {} });
		assert.equal(ending.groups[0].seats[0].score, 0);
	});

	it("an unfinished or abandoned table has no ending", () => {
		assert.equal(readEnding({ report: null }, {}), null);
		assert.equal(readEnding({ report: { reason: "abandoned" } }, {}), null);
	});
});
