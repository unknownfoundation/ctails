// A measured turn light includes live cards and excludes retired cards.
import assert from "node:assert/strict";
import { it } from "node:test";
import { readHandLight } from "../../../../../../src/cloudforest/features/table/adapters/light-boxes.mjs";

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
