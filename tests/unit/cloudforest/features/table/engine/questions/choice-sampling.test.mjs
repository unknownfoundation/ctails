// Cloud Forest contract cases for random draws and choice sampling.

import {
	inputs as ruleBookFixtureInputs,
	ruleBook as ruleBookFixtureRuleBook,
	tableFor as ruleBookFixtureTableFor,
	draft as ruleBookFixtureDraft,
	doAction as ruleBookFixtureDoAction,
} from "../../../../../../fixtures/cloudforest/rule-book-fixture.mjs";
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { buildSeededRandom } from "../../../../../../../src/shared/adapters/build-seeded-random.mjs";
import { card } from "../../../../../../fixtures/cloudforest/table-fixtures.mjs";
import {
	listAnsweredIds,
	isVerdictConsistentWithPicks,
	selectSampledChoices,
	hasExactPicks,
} from "../../../../../../../src/cloudforest/features/table/engine/questions/choice-sampling.mjs";
import { config } from "../../../../../../../src/cloudforest/build/content/page-settings.mjs";
import { compareAsText } from "../../../../../../support/compare-as-text.mjs";

const INVALID_CHOICE_IDS_WRONG_PATTERN =
	/Invalid choice IDs|has 1 wrong choices; requires 2/;
const CHOICE_VERSION_PATTERN = /choice version/;
const CHOICE_IDS_PATTERN = /choice IDs/;

it("only accepts empty picks for a spoken or timed-out verdict", () => {
	const readCard = () => ({ right: ["a"] });
	for (const [mode, outcome] of [
		["aloud", "right"],
		["pick", "late"],
	]) {
		assert.equal(
			isVerdictConsistentWithPicks({
				way: mode,
				row: { id: "card", outcome, picks: [] },
				card: readCard,
				rightVerdict: "right",
			}),
			true,
		);
		assert.equal(
			isVerdictConsistentWithPicks({
				way: mode,
				row: { id: "card", outcome, picks: ["a"] },
				card: readCard,
				rightVerdict: "right",
			}),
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
			isVerdictConsistentWithPicks({
				way: "pick",
				row: { id: "card", outcome, picks },
				card: readCard,
				rightVerdict: "right",
			}),
			accepted,
		);
	}
});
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
	it("requires a version and explicit distinct right IDs to open a multi-answer question", () => {
		const row = card("two", { right: ["right:a", "right:b"] });
		assert.throws(
			() => selectSampledChoices(row, buildSeededRandom(3), 2),
			new RegExp(CHOICE_VERSION_PATTERN),
		);
		assert.throws(
			() =>
				selectSampledChoices(
					{ ...row, choiceVersion: 99 },
					buildSeededRandom(3),
					2,
				),
			new RegExp(CHOICE_VERSION_PATTERN),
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
			new RegExp(CHOICE_IDS_PATTERN),
		);
	});
	it("accepts exactly two wrong choices and rejects incomplete or ambiguous choice IDs", () => {
		const question = card("minimum", { wrong: ["first", "second"] });
		assert.deepEqual(
			selectSampledChoices(question, buildSeededRandom(3), 2).sort(
				compareAsText,
			),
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
				new RegExp(INVALID_CHOICE_IDS_WRONG_PATTERN),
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
			].sort(compareAsText),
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
