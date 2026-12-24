import assert from "node:assert/strict";
import { it } from "node:test";
import {
	requireValidChoiceIds,
	requireWrongChoices,
} from "../../../../../../../src/cloudforest/features/table/engine/questions/choice-supply.mjs";
import { card } from "../../../../../../fixtures/cloudforest/table-fixtures.mjs";

const singleCard = { id: "single", wrong: ["first", "second"] };

const CHOICE_VERSION_PATTERN = /choiceVersion/;

const CHOICE_IDS_PATTERN = /choice IDs/i;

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

it("refuses ambiguous or unsupported choice records before admission", () => {
	const row = card("two", { right: ["right:a", "right:b"] });
	assert.throws(() => requireValidChoiceIds(row), CHOICE_VERSION_PATTERN);
	assert.throws(
		() => requireValidChoiceIds({ ...row, choiceVersion: 99 }),
		CHOICE_VERSION_PATTERN,
	);
	assert.throws(
		() =>
			requireValidChoiceIds({
				...row,
				choiceVersion: 2,
				right: ["dup", "dup"],
			}),
		CHOICE_IDS_PATTERN,
	);
	const question = card("minimum", { wrong: ["first", "second"] });
	for (const fields of [
		{ choiceVersion: 2, right: [] },
		{ wrong: ["first", ""] },
		{ wrong: ["first", 2] },
		{ wrong: ["first", "answer"] },
	])
		assert.throws(
			() => requireValidChoiceIds({ ...question, ...fields }),
			CHOICE_IDS_PATTERN,
		);
});
