// Time spent pressing the deck cannot consume any of the next answer's clock.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { game } from "./sheet-table.mjs";

describe("Answer clock during takes", () => {
	for (const id of ["last-card", "ladder", "collect"])
		it(id + " keeps the clock clear across a rebuild and a draw", () => {
			const match = game(id, id === "ladder" ? 1 : 2, 5);
			const t = match.table;
			const available = t.zones.deck.splice(1);
			t.zones.pile.push(...available);
			if (id === "collect") {
				match.press(match.actions("play")[0]);
				match.answer("right");
				match.choose("next");
			} else if (id === "last-card") {
				const card = match
					.actions("play")
					.find((a) => t.cardPlaces[a.id].kind === "king");
				assert.ok(card, "opening has a king for the two-card penalty");
				match.press(card);
				match.answer("wrong");
				match.choose("next");
			} else {
				const hand = t.zones["hand:" + t.turnSeat];
				for (const card of hand.splice(1)) {
					delete t.cardQuestions[card];
					t.zones.pile.push(card);
				}
				t.zones.pile.push(t.zones.deck.shift());
				match.playCard();
				match.answer("wrong");
				match.choose("next");
			}
			const before = match.table;
			assert.equal(before.answerLeftMs, null);
			match.press(match.actions("draw")[0], before.answerMs * 2);
			assert.equal(match.table.answerLeftMs, null);
			assert.equal(match.table.answerDeadline, undefined);
			assert.equal(match.table.rebuilds, 1);
			assert.ok(
				!match.events.some((e) =>
					["questionOpened", "timeUp", "signal"].includes(e.type),
				),
			);
		});
});
