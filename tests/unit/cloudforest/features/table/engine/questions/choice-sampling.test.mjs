// Cloud Forest contract cases for random draws and choice sampling.

import * as ruleBookFixture from "../../../../../../support/cloudforest/rule-book-fixture.mjs";
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { buildSeededRandom } from "../../../../../../../src/shared/adapters/build-seeded-random.mjs";
import { card } from "../../../../../../support/cloudforest/fixtures.mjs";
import {
	listAnsweredIds,
	isVerdictConsistentWithPicks,
	selectSampledChoices,
	hasExactPicks,
} from "../../../../../../../src/cloudforest/features/table/engine/questions/choice-sampling.mjs";
import { config } from "../../../../../../../src/cloudforest/build/content/page-settings.mjs";

it("only accepts empty picks for a spoken or timed-out verdict", () => {
	const readCard = () => ({ right: ["a"] });
	for (const [mode, outcome] of [
		["aloud", "right"],
		["pick", "late"],
	]) {
		assert.equal(
			isVerdictConsistentWithPicks(
				mode,
				{ id: "card", outcome, picks: [] },
				readCard,
				"right",
			),
			true,
		);
		assert.equal(
			isVerdictConsistentWithPicks(
				mode,
				{ id: "card", outcome, picks: ["a"] },
				readCard,
				"right",
			),
			false,
		);
	}
});

it("checks both directions of a picked verdict against the card's right set", () => {
	const readCard = () => ({ right: ["a", "b"] });
	for (const [outcome, picks, accepted] of [
		["right", ["b", "a"], true],
		["right", ["a", "c"], false],
		["wrong", ["a", "c"], true],
		["wrong", ["b", "a"], false],
		["wrong", ["a"], false],
	]) {
		assert.equal(
			isVerdictConsistentWithPicks(
				"pick",
				{ id: "card", outcome, picks },
				readCard,
				"right",
			),
			accepted,
		);
	}
});
describe("draws", () => {
	it("6 samples every distractor without replacement and judges exact future right sets", () => {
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
			choices.forEach((c) => {
				seen.add(c);
			});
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
	it("6 requires a version and explicit distinct right IDs to open a multi-answer question", () => {
		const row = card("two", { right: ["right:a", "right:b"] });
		assert.throws(
			() => selectSampledChoices(row, buildSeededRandom(3), 2),
			/choice version/,
		);
		assert.throws(
			() =>
				selectSampledChoices(
					{ ...row, choiceVersion: 99 },
					buildSeededRandom(3),
					2,
				),
			/choice version/,
		);
		const selected = selectSampledChoices(
			{ ...row, choiceVersion: 2 },
			buildSeededRandom(3),
			2,
		);
		assert.equal(selected.length, 4);
		assert.ok(selected.includes("right:a") && selected.includes("right:b"));
		assert.throws(
			() =>
				selectSampledChoices(
					{ ...row, choiceVersion: 2, right: ["dup", "dup"] },
					buildSeededRandom(3),
					2,
				),
			/choice IDs/,
		);
	});
	it("6 accepts exactly two wrong choices and rejects incomplete or ambiguous choice IDs", () => {
		const question = card("minimum", { wrong: ["first", "second"] });
		assert.deepEqual(
			selectSampledChoices(question, buildSeededRandom(3), 2).sort(),
			["answer", "first", "second"],
		);
		for (const fields of [
			{ choiceVersion: 2, right: [] },
			{ wrong: ["first"] },
			{ wrong: ["first", ""] },
			{ wrong: ["first", 2] },
			{ wrong: ["first", "answer"] },
		]) {
			assert.throws(
				() =>
					selectSampledChoices(
						{ ...question, ...fields },
						buildSeededRandom(3),
						2,
					),
				/Invalid choice IDs|has 1 wrong choices; requires 2/,
			);
		}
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
			].sort(),
			["a", "b"],
		);
		assert.deepEqual(
			[...listAnsweredIds(cards, ["one"], { one: [], two: ["b"] })],
			[],
		);
	});
});

{
	const { inputs, ruleBook, tableFor, draft, doAction } = ruleBookFixture;

	describe("site rule book", () => {
		it("The configured wrong-choice count appears in pick questions", () => {
			const book = ruleBook({}, { ...config, wrongChoiceCount: 3 });
			const engine = tableFor(book, "last-card");
			const start = engine.start(draft(book, "last-card", 2), inputs).table;
			const action = engine
				.listLegalActions(start)
				.find((row) => row.type === "play");
			const { table } = doAction(engine, start, "play", { id: action.id });
			assert.equal(table.question.choices.length, 4);
			assert.ok(table.question.choices.includes("answer"));
			assert.equal(
				engine.isCheckpointValid({
					...table,
					question: {
						...table.question,
						choices: table.question.choices.filter(
							(_choice, index) => index !== 0,
						),
					},
				}),
				false,
			);
		});
	});
}
