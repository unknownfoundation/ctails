// chooses the largest compatible group even when the first card touches two facts.
import assert from "node:assert/strict";
import { it } from "node:test";
import {
	countIndependentStock,
	selectIndependentQuestions,
} from "../../../../../../../src/cloudforest/features/table/engine/questions/evidence-supply.mjs";

it("chooses the largest compatible group even when the first card touches two facts", () => {
	const cards = [
		{ id: "combined", rests_on: ["a", "b"] },
		{ id: "one", rests_on: ["a"] },
		{ id: "two", rests_on: ["b"] },
	];
	assert.equal(countIndependentStock(cards), 2);
	assert.deepEqual(
		selectIndependentQuestions({
			questions: cards,
			random: null,
			answered: new Set(),
		}),
		[cards[1], cards[2]],
	);
});
