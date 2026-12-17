// Fixed hands let the same winning play fall on every seat of a round.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { lastCardTable } from "./sheet-table.mjs";

const cone = ["number", "cone"],
	leaf = ["number", "leaf"];
function winningPosition(size, index, _kind = "number") {
	const match = lastCardTable({ seats: size });
	const seats = match.arrange({
		hands: Array.from({ length: size }, (_, i) =>
			i === index ? [cone] : [cone, leaf],
		),
		stock: [leaf, cone],
	});
	match.table.turnSeat = seats[index];
	match.table.starter = seats[0];
	return { match, seats };
}
function playRight(match) {
	match.press("play");
	match.judge("right");
	match.press("next");
}
describe("The finishing round", () => {
	for (const size of [2, 3, 4])
		for (let index = 0; index < size; index++) {
			it(
				"a winner in seat " +
					(index + 1) +
					" of " +
					size +
					" leaves only the later seats",
				() => {
					const { match, seats } = winningPosition(size, index);
					playRight(match);
					assert.deepEqual(match.table.finishingRound, {
						reached: [seats[index]],
						toPlay: seats.slice(index + 1),
					});
					if (index === size - 1)
						assert.equal(match.table.endReason, "empty-hand");
					else {
						assert.equal(match.table.turnSeat, seats[index + 1]);
						assert.equal(match.table.endReason, null);
						assert.ok(match.engine.validate(match.table));
					}
				},
			);
		}
	for (const kind of ["jack", "ace", "king"])
		it("a finishing " + kind + " keeps the fixed order", () => {
			const match = lastCardTable({ seats: 4 });
			const seats = match.arrange({
				hands: [[cone], [[kind, "cone"], leaf], [cone, leaf], [cone, leaf]],
				stock: [cone, leaf, cone],
			});
			match.table.starter = seats[0];
			playRight(match);
			playRight(match);
			assert.deepEqual(match.table.finishingRound, {
				reached: [seats[0]],
				toPlay: seats.slice(2),
			});
			assert.equal(match.table.turnSeat, seats[2]);
			assert.deepEqual(
				match.table.owed[seats[2]],
				kind === "king" ? [{ reason: "king", count: 2 }] : [],
			);
			if (kind === "ace") assert.equal(match.table.lastCard.direction, -1);
		});
	it("every later finisher remains first and the final turn closes the round", () => {
		const match = lastCardTable({ seats: 3 });
		const seats = match.arrange({
			hands: [[cone], [cone], [cone]],
			stock: [leaf],
		});
		match.table.starter = seats[0];
		for (const seat of seats) {
			assert.equal(match.table.turnSeat, seat);
			playRight(match);
		}
		assert.deepEqual(match.table.finishingRound, {
			reached: seats,
			toPlay: [],
		});
		assert.deepEqual(
			match.table.report.places.map((row) => row.place),
			[1, 1, 1],
		);
	});
});
