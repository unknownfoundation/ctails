// The count changes on the empty deck boundary and the followed card stays on the pile.

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { calculateTextOrder } from "../../../../../../../scripts/shared/repository/calculate-text-order.mjs";
import { config } from "../../../../../../../src/cloudforest/build/content/page-settings.mjs";
import { resolveSelectedOffer } from "../../../../../../../src/cloudforest/engine/offer.mjs";
import {
	cards as ruleBookFixtureCards,
	draft as ruleBookFixtureDraft,
	inputs as ruleBookFixtureInputs,
	ruleBook as ruleBookFixtureRuleBook,
	tableFor as ruleBookFixtureTableFor,
} from "../../../../../../fixtures/cloudforest/rule-book-fixture.mjs";
import { game } from "../../../../../../fixtures/cloudforest/sheet-table.mjs";

describe("The physical deck", () => {
	for (const limit of [1, 2, 3])
		it(`${limit} decks count the live deck, including a one-card deck`, async () => {
			const { countDecksLeft: decksLeft } = await import(
				"../../../../../../../src/cloudforest/engine/count-decks-left.mjs"
			);
			const { table } = game({ id: "ladder", seats: 1, length: 5 });
			table.rules.game.deckCount = limit;
			for (let laid = 0; laid < limit; laid++) {
				table.rebuilds = laid;
				table.zones.deck = ["last"];
				assert.equal(decksLeft(table), limit - laid);
				table.zones.deck = [];
				assert.equal(decksLeft(table), limit - laid - 1);
			}
		});
	for (const gather of [false, true])
		it(
			gather
				? "a due take rebuilds from every pile card except the followed one"
				: "a due take ends when there is nothing to gather",
			() => {
				const match = game({ id: "last-card", seats: 2 });
				const ordinary = match
					.actions("play")
					.find(({ id }) => match.table.cardPlaces[id].kind === "number");
				match.press(ordinary);
				match.answer("wrong");
				const deck = match.table.zones.deck;
				const available = gather ? deck.splice(0, 2) : [];
				match.table.zones.pile.unshift(...available);
				const other = match.table.seats.find(({ id }) => id !== ordinary.seat);
				match.table.zones[`hand:${other.id}`].push(...deck.splice(0));
				match.choose("next");
				assert.equal(match.table.endReason, gather ? null : "decks-spent");
				assert.deepEqual(match.table.zones.pile, [ordinary.id]);
				assert.deepEqual(
					[...match.table.zones.deck].sort(calculateTextOrder),
					available.sort(),
				);
				assert.equal(match.table.rebuilds, Number(gather));
			},
		);
});

{
	const cards = ruleBookFixtureCards,
		inputs = ruleBookFixtureInputs,
		ruleBook = ruleBookFixtureRuleBook,
		tableFor = ruleBookFixtureTableFor,
		draft = ruleBookFixtureDraft;

	describe("site rule book", () => {
		it("A configured hand size is dealt even when there are fewer questions", () => {
			const book = ruleBook({}, { ...config, handSize: 5 });
			const rule = book.games["last-card"];
			// no hand limit: a seat draws until a card fits
			assert.equal(Object.hasOwn(rule, "handLimit"), false);
			const tooSmall = resolveSelectedOffer({
				rule,
				cards: cards.filter((record) => record.band === "ace").slice(0, 9),
				areas: ["one"],
				seats: 2,
			});
			assert.deepEqual(tooSmall.reasons, []);
			const { table } = tableFor(book, "last-card", tooSmall.pool).start(
				draft({ book, id: "last-card", seats: 2 }),
				inputs,
			);
			assert.deepEqual(
				table.seats.map((seat) => table.zones[`hand:${seat.id}`].length),
				[5, 5],
			);
		});
	});
}
