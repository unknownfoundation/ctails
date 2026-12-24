// makes the hand keyboard reachable only while it scrolls.
import assert from "node:assert/strict";
import { it } from "node:test";
import { paintHandScroll } from "../../../../../../src/cloudforest/features/table/views/table-layout.mjs";

it("makes the hand keyboard reachable only while it scrolls", () => {
	const marks = [];
	const hand = { toggleAttribute: (...args) => marks.push(args) };
	paintHandScroll(hand, true);
	assert.equal(hand.tabIndex, 0);
	paintHandScroll(hand, false);
	assert.equal(hand.tabIndex, -1);
	assert.deepEqual(marks, [
		["data-hand-scroll", true],
		["data-hand-scroll", false],
	]);
});
