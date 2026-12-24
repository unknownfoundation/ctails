// Cloud Forest contract cases for random draws and choice sampling.

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { calculateTextOrder } from "../../../../../../../scripts/shared/repository/calculate-text-order.mjs";
import { config } from "../../../../../../../src/cloudforest/build/content/page-settings.mjs";
import {
	hasExactPicks,
	listAnsweredIds,
	selectSampledChoices,
} from "../../../../../../../src/cloudforest/features/table/engine/questions/choice-sampling.mjs";
import { buildSeededRandom } from "../../../../../../../src/shared/adapters/build-seeded-random.mjs";
import {
	doAction as ruleBookFixtureDoAction,
	draft as ruleBookFixtureDraft,
	inputs as ruleBookFixtureInputs,
	ruleBook as ruleBookFixtureRuleBook,
	tableFor as ruleBookFixtureTableFor,
} from "../../../../../../fixtures/cloudforest/rule-book-fixture.mjs";
import { card } from "../../../../../../fixtures/cloudforest/table-fixtures.mjs";

describe("draws", () => {
	it("samples every distractor without replacement and judges exact future right sets", () => {
		const seen = new Set();
		for (let seed = 0; seed < 64; seed++) {
			const choices = selectSampledChoices(
				card("q"),
				buildSeededRandom(seed),
				2,
			);
			assert.equal(choices.length, 3);
			assert.equal(new Set(choices).size, 3);
			assert.ok(choices.includes("answer"));
			for (const c of choices) {
				seen.add(c);
			}
		}
		assert.equal(seen.size, 6);
		for (const [picks, right] of [
			[["b", "a"], true],
			[["a"], false],
			[["a", "a"], false],
			[["a", "b", "c"], false],
		])
			assert.equal(hasExactPicks(picks, ["a", "b"]), right);
	});
	it("samples both right choices of a validated multi-answer question", () => {
		const row = card("two", { right: ["right:a", "right:b"] });
		const selected = selectSampledChoices(
			{ ...row, choiceVersion: 2 },
			buildSeededRandom(3),
			2,
		);
		assert.equal(selected.length, 4);
		assert.ok(selected.includes("right:a") && selected.includes("right:b"));
	});
	it("samples exactly two wrong choices", () => {
		const question = card("minimum", { wrong: ["first", "second"] });
		assert.deepEqual(
			selectSampledChoices(question, buildSeededRandom(3), 2).sort(
				calculateTextOrder,
			),
			["answer", "first", "second"],
		);
	});
	it("a history entry counts as answered only for a card of the area whose history holds it, and only for a selected area", () => {
		const cards = [card("a", { area: "one" }), card("b", { area: "two" })];
		assert.deepEqual(
			[
				...listAnsweredIds(cards, ["one", "two"], {
					one: ["a", "b"],
					two: ["a"],
				}),
			],
			["a"],
		);
		assert.deepEqual(
			[
				...listAnsweredIds(cards, ["one", "two"], { one: ["a"], two: ["b"] }),
			].sort(calculateTextOrder),
			["a", "b"],
		);
		assert.deepEqual(
			[...listAnsweredIds(cards, ["one"], { one: [], two: ["b"] })],
			[],
		);
	});
});

{
	const inputs = ruleBookFixtureInputs,
		ruleBook = ruleBookFixtureRuleBook,
		tableFor = ruleBookFixtureTableFor,
		draft = ruleBookFixtureDraft,
		doAction = ruleBookFixtureDoAction;

	describe("site rule book", () => {
		it("The configured wrong-choice count appears in pick questions", () => {
			const book = ruleBook({}, { ...config, wrongChoiceCount: 3 });
			const engine = tableFor(book, "last-card");
			const start = engine.start(
				draft({ book, id: "last-card", seats: 2 }),
				inputs,
			).table;
			const action = engine
				.listLegalActions(start)
				.find((row) => row.type === "play");
			const { table } = doAction({
				engine,
				table: start,
				type: "play",
				fields: { id: action.id },
			});
			assert.equal(table.question.choices.length, 4);
			assert.ok(table.question.choices.includes("answer"));
		});
	});
}
