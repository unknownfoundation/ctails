// The count changes on the empty deck boundary and the followed card stays on the pile.
import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { game } from "./sheet-table.mjs";

describe("The physical deck", () => {
	for (const limit of [1, 2, 3])
		it(
			limit + " decks count the live deck, including a one-card deck",
			async () => {
				const { countDecksLeft: decksLeft } = await import(
					"../../../src/cloudforest/engine/deck/card-deck.mjs"
				);
				const { table } = game("ladder", 1, 5);
				table.rules.game.deckRebuildLimit = limit;
				for (let laid = 0; laid < limit; laid++) {
					table.rebuilds = laid;
					table.zones.deck = ["last"];
					assert.equal(decksLeft(table), limit - laid);
					table.zones.deck = [];
					assert.equal(decksLeft(table), limit - laid - 1);
				}
			},
		);
	for (const gather of [false, true])
		it(
			gather
				? "a due take rebuilds from every pile card except the followed one"
				: "a due take ends when there is nothing to gather",
			() => {
				const match = game("last-card", 2);
				const ordinary = match
					.actions("play")
					.find(({ id }) => match.table.cardPlaces[id].kind === "number");
				match.press(ordinary);
				match.answer("wrong");
				const deck = match.table.zones.deck;
				const available = gather ? deck.splice(0, 2) : [];
				match.table.zones.pile.unshift(...available);
				const other = match.table.seats.find(({ id }) => id !== ordinary.seat);
				match.table.zones["hand:" + other.id].push(...deck.splice(0));
				match.choose("next");
				assert.equal(match.table.endReason, gather ? null : "decks-spent");
				assert.deepEqual(match.table.zones.pile, [ordinary.id]);
				assert.deepEqual([...match.table.zones.deck].sort(), available.sort());
				assert.equal(match.table.rebuilds, Number(gather));
			},
		);
});
