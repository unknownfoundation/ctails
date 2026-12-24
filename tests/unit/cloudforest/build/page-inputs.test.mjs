// The page projections share one prepared rule book and deck.

import assert from "node:assert/strict";
import { it } from "node:test";
import {
	forest as publishedDeck,
	ruleBook,
} from "../../../../src/cloudforest/build/content/page-data.mjs";
import { readPageInputs } from "../../../../src/cloudforest/build/page-inputs.mjs";

it("reuses the initialized rule book and deck on a second composition", () => {
	readPageInputs();
	const captured = [ruleBook, publishedDeck];
	readPageInputs();
	assert.equal(ruleBook, captured[0]);
	assert.equal(publishedDeck, captured[1]);
	assert.ok(publishedDeck.cards.length > 0);
});

it("resolves the exported offers to the four supported games", () => {
	readPageInputs();
	assert.deepEqual(Object.keys(ruleBook.games), [
		"last-card",
		"ladder",
		"collect",
		"flash",
	]);
});
