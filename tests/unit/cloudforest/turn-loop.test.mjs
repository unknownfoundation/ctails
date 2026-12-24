// A king hands its penalty to one seat and keeps the turn there through both presses.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { game, hand } from "./sheet-table.mjs";

describe("The king’s turn", () => {
	for (const outcome of ["right", "wrong", "late"]) {
		it(
			"a " +
				outcome +
				" king queues two presses on the owing seat before another play",
			() => {
				let match;
				for (let seed = 0; seed < 64; seed++) {
					match = game("last-card", 2, undefined, undefined, seed);
					if (
						match
							.actions("play")
							.some(({ id }) => match.table.cardPlaces[id].kind === "king")
					)
						break;
				}
				const king = match
					.actions("play")
					.find(({ id }) => match.table.cardPlaces[id].kind === "king");
				const actor = king.seat;
				const receiver =
					outcome === "right"
						? match.table.seats.find(({ id }) => id !== actor).id
						: actor;
				match.press(king);
				assert.deepEqual(
					match.events.map((event) => event.type),
					["played", "questionOpened"],
				);
				const before = hand(match.table, receiver).length;
				if (outcome === "late")
					match.press(match.actions("clock")[0], match.table.answerMs);
				else match.answer(outcome);
				assert.equal(hand(match.table, receiver).length, before);
				match.choose("next");
				for (const count of [2, 1]) {
					assert.equal(match.table.phase, "owing");
					assert.equal(match.table.turnSeat, receiver);
					assert.deepEqual(match.table.owed[receiver], [
						{ reason: "king", count },
					]);
					assert.equal(match.table.question, null);
					assert.equal(match.table.answerLeftMs, null);
					assert.ok(match.engine.validate(match.table));
					match.choose("draw");
					assert.equal(hand(match.table, receiver).length, before + 3 - count);
				}
				assert.equal(match.table.zones.pile.at(-1), king.id);
			},
		);
	}
});
