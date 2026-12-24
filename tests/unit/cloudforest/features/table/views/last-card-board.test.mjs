// The view prints the supplied effect count through the locale.
import assert from "node:assert/strict";
import { it } from "node:test";
import { renderLastCardBoard } from "../../../../../../src/cloudforest/features/table/views/last-card-board.mjs";

it("prints a counted effect with the supplied count", () => {
	const result = renderLastCardBoard({
		state: "right",
		effects: [
			{ className: "effect", key: "card.effect.queen", values: { count: 2 } },
		],
		words: (key, { count }) => `${key} ${count}`,
		question: ({ effect }) => effect,
	});
	assert.equal(result.question, '<p class="effect">card.effect.queen 2</p>');
});
