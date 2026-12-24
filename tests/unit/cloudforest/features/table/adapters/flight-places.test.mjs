// uses the table centre while the deck has no measured box.
import assert from "node:assert/strict";
import { it } from "node:test";
import {
	readDeckLaunchBounds,
	readPileOrigin,
	readSuitWindow,
	readSuitButton,
} from "../../../../../../src/cloudforest/features/table/adapters/flight-places.mjs";
import {
	SUIT_WINDOW,
	SUITS_BUTTON,
} from "../../../../../../src/cloudforest/features/table/consts/table-markup.mjs";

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

it("looks up the suit window and the suit buttons inside the table it is given", () => {
	const table = {};
	const asked = [];
	const find = (selector, scope) => {
		asked.push([selector, scope]);
		return { selector };
	};
	assert.equal(readSuitWindow(table, find).selector, SUIT_WINDOW);
	assert.equal(readSuitButton(table, find).selector, SUITS_BUTTON);
	assert.deepEqual(asked, [
		[SUIT_WINDOW, table],
		[SUITS_BUTTON, table],
	]);
});
