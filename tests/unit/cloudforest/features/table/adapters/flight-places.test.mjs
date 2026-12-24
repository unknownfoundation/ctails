// uses the table centre while the deck has no measured box.
import assert from "node:assert/strict";
import { it } from "node:test";
import {
	readDeckLaunchBounds,
	readPileOrigin,
} from "../../../../../../src/cloudforest/features/table/adapters/flight-places.mjs";

it("uses the table centre while the deck has no measured box", () => {
	const deck = { getClientRects: () => [] };
	const table = {};
	const rect = { left: 12, top: 34, width: 56, height: 78 };
	const find = (selector, scope) => {
		assert.equal(selector, ".centre");
		assert.equal(scope, table);
		return { getBoundingClientRect: () => rect };
	};
	assert.equal(readDeckLaunchBounds(deck, table, find), rect);
	assert.equal(readPileOrigin(deck), null);
});
