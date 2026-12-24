// captures and scrolls the active hand.
import assert from "node:assert/strict";
import { it } from "node:test";
import {
	writeHandDragCapture,
	scrollHandTo,
} from "../../../../../../src/cloudforest/features/table/adapters/hand-rail.mjs";

it("captures and scrolls the active hand", () => {
	const calls = [];
	const hand = {
		setPointerCapture: (id) => calls.push(id),
		setAttribute: (...attribute) => calls.push(attribute),
	};
	writeHandDragCapture(hand, 33);
	scrollHandTo(hand, 56);
	assert.deepEqual(calls, [33, ["data-hand-drag", ""]]);
	assert.equal(hand.scrollLeft, 56);
});
