// A measured turn light includes live cards and excludes retired cards.
import assert from "node:assert/strict";
import { it } from "node:test";
import {
	readHandLight,
	readDeckLight,
} from "../../../../../../src/cloudforest/features/table/adapters/light-boxes.mjs";
import { FRONT_STACK } from "../../../../../../src/cloudforest/features/table/consts/table-markup.mjs";

it("passes the hand's box and only the active card's face box", () => {
	const box = { width: 120 };
	const active = {
		matches: () => false,
		getBoundingClientRect: () => ({ left: 20 }),
	};
	const retired = { matches: () => true };
	const hand = { getBoundingClientRect: () => box };
	const seat = {};
	const result = readHandLight(
		seat,
		(_key, parent) => (parent === seat ? hand : { offsetHeight: 40 }),
		() => [active, retired],
	);
	assert.deepEqual(result, { box, cardHeight: 40, cards: [{ left: 20 }] });
});

it("reads the box of the front stack of the table, and nothing when the table has none", () => {
	const table = {};
	const box = { left: 4, top: 5, width: 60, height: 90 };
	const withStack = (selector, scope) => {
		assert.equal(selector, FRONT_STACK);
		assert.equal(scope, table);
		return { getBoundingClientRect: () => box };
	};
	assert.equal(readDeckLight(table, withStack), box);
	assert.equal(
		readDeckLight(table, () => null),
		undefined,
	);
});
