import {
	cards as ruleBookFixtureCards,
	inputs as ruleBookFixtureInputs,
	ruleBook as ruleBookFixtureRuleBook,
	tableFor as ruleBookFixtureTableFor,
	draft as ruleBookFixtureDraft,
} from "../../../../../../fixtures/cloudforest/rule-book-fixture.mjs";
import assert from "node:assert/strict";
import { it, describe } from "node:test";
import { requireWrongChoices } from "../../../../../../../src/cloudforest/features/table/engine/questions/choice-supply.mjs";
import { config } from "../../../../../../../src/cloudforest/build/content/page-settings.mjs";
import { card } from "../../../../../../fixtures/cloudforest/table-fixtures.mjs";

const SHORT_PATTERN = /short.*2.*3/;

const singleCard = { id: "single", wrong: ["first", "second"] };

it("accepts as many wrong choices as the setting requires", () => {
	assert.equal(requireWrongChoices(singleCard, 2), undefined);
});

it("accepts a pool larger than the requested choice count", () => {
	assert.equal(requireWrongChoices(singleCard, 1), undefined);
});

it("identifies a choice count that is not a positive whole number", () => {
	for (const count of [0, -1, 1.5])
		assert.throws(() => requireWrongChoices(singleCard, count), {
			message: `Invalid wrong-choice count for single: ${count}`,
		});
});

it("identifies a card with no wrong-choice list", () => {
	assert.throws(
		() => requireWrongChoices({ id: "single", wrong: "wrong" }, 1),
		{
			message: "Invalid wrong choices for single",
		},
	);
});

it("identifies the card and the available and requested counts when the pool is short", () => {
	assert.throws(() => requireWrongChoices(singleCard, 3), {
		message: "Card single has 2 wrong choices; requires 3",
	});
});

{
	const cards = ruleBookFixtureCards,
		inputs = ruleBookFixtureInputs,
		ruleBook = ruleBookFixtureRuleBook,
		tableFor = ruleBookFixtureTableFor,
		draft = ruleBookFixtureDraft;

	describe("site rule book", () => {
		it("A reachable short card fails before a game starts", () => {
			const book = ruleBook({}, { ...config, wrongChoiceCount: 3 });
			const deck = [card("short", { wrong: ["a", "b"] }), ...cards];
			assert.throws(
				() =>
					tableFor(book, "last-card", deck).start(
						draft({ book, id: "last-card", seats: 2 }),
						inputs,
					),
				new RegExp(SHORT_PATTERN),
			);
		});
	});
}
