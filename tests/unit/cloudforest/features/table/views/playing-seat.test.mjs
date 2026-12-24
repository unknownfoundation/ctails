// draws the current rung out of the model's target.
import assert from "node:assert/strict";
import { it } from "node:test";
import {
	paintRungProgress,
	paintSeatHand,
} from "../../../../../../src/cloudforest/features/table/views/playing-seat.mjs";

it("draws the current rung out of the model's target", () => {
	const progress = {};
	const bar = {
		hidden: true,
		querySelector: (selector) => (selector === "progress" ? progress : null),
	};
	paintRungProgress({ bar, shown: true, value: 3, target: 10 });
	assert.equal(bar.hidden, false);
	assert.deepEqual(progress, { max: 10, value: 3 });
});

it("paints the cards of a hand without writing a card count that no stylesheet reads", () => {
	const written = [];
	const children = [];
	const hand = {
		children,
		scrollLeft: 0,
		hidden: true,
		style: { setProperty: (name) => written.push(name) },
		insertBefore: (row, before) =>
			children.splice(
				before ? children.indexOf(before) : children.length,
				0,
				row,
			),
	};
	const renderCard = (id) => ({
		row: {
			id,
			style: { setProperty: () => undefined },
			toggleAttribute: () => undefined,
			remove: () => undefined,
		},
		arriving: false,
	});
	paintSeatHand({
		seat: {},
		findElement: () => hand,
		selectElements: () => [],
		handState: { ids: ["a", "b"], hidden: false, renderCard },
	});
	assert.deepEqual(
		children.map((row) => row.id),
		["a", "b"],
	);
	assert.equal(hand.hidden, false);
	assert.deepEqual(written, []);
});
