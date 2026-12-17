// Cloud Forest contract cases for random draws and choice sampling.
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { buildSeededRandom } from "../../../src/shared/adapters/build-seeded-random.mjs";
import { card } from "./fixtures.mjs";
import { randomAt } from "../../../src/cloudforest/engine/deck/random-draws.mjs";
import {
	answeredIds,
	sampleChoices,
	exactPicks,
} from "../../../src/cloudforest/engine/questions/choice-sampling.mjs";
describe("draws", () => {
	it("6 samples every distractor without replacement and judges exact future right sets", () => {
		const seen = new Set();
		for (let seed = 0; seed < 64; seed++) {
			const choices = sampleChoices(card("q"), buildSeededRandom(seed), 2);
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
			assert.equal(exactPicks(picks, ["a", "b"]), right);
	});
	it("6 requires a version and explicit distinct right IDs to open a multi-answer question", () => {
		const row = card("two", { right: ["right:a", "right:b"] });
		assert.throws(
			() => sampleChoices(row, buildSeededRandom(3), 2),
			/choice version/,
		);
		assert.throws(
			() =>
				sampleChoices({ ...row, choiceVersion: 99 }, buildSeededRandom(3), 2),
			/choice version/,
		);
		const selected = sampleChoices(
			{ ...row, choiceVersion: 2 },
			buildSeededRandom(3),
			2,
		);
		assert.equal(selected.length, 4);
		assert.ok(selected.includes("right:a") && selected.includes("right:b"));
		assert.throws(
			() =>
				sampleChoices(
					{ ...row, choiceVersion: 2, right: ["dup", "dup"] },
					buildSeededRandom(3),
					2,
				),
			/choice IDs/,
		);
	});
	it("6 accepts exactly two wrong choices and rejects incomplete or ambiguous choice IDs", () => {
		const question = card("minimum", { wrong: ["first", "second"] });
		assert.deepEqual(sampleChoices(question, buildSeededRandom(3), 2).sort(), [
			"answer",
			"first",
			"second",
		]);
		for (const fields of [
			{ choiceVersion: 2, right: [] },
			{ wrong: ["first"] },
			{ wrong: ["first", ""] },
			{ wrong: ["first", 2] },
			{ wrong: ["first", "answer"] },
		]) {
			assert.throws(
				() =>
					sampleChoices({ ...question, ...fields }, buildSeededRandom(3), 2),
				/Invalid choice IDs|has 1 wrong choices; requires 2/,
			);
		}
	});
	it("a history entry counts as answered only for a card of the area whose history holds it, and only for a selected area", () => {
		const cards = [card("a", { area: "one" }), card("b", { area: "two" })];
		assert.deepEqual(
			[...answeredIds(cards, ["one", "two"], { one: ["a", "b"], two: ["a"] })],
			["a"],
		);
		assert.deepEqual(
			[
				...answeredIds(cards, ["one", "two"], { one: ["a"], two: ["b"] }),
			].sort(),
			["a", "b"],
		);
		assert.deepEqual(
			[...answeredIds(cards, ["one"], { one: [], two: ["b"] })],
			[],
		);
	});
	it("33 restores the next draw exactly at every intermediate count", () => {
		const uninterrupted = buildSeededRandom(23);
		for (let draws = 0; draws < 30; draws++)
			assert.equal(
				randomAt({ seed: 23, draws }, buildSeededRandom)(),
				uninterrupted(),
			);
		const values = [0.99, 0, 0.99, 0.99];
		assert.deepEqual(
			sampleChoices(card("q"), () => values.shift(), 2),
			["wrong:4", "wrong:0", "answer"],
		);
		assert.equal(values.length, 0);
	});
});
