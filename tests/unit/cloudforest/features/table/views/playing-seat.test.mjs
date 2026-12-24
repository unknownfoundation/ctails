// draws the current rung out of the model's target.
import assert from "node:assert/strict";
import { it } from "node:test";
import { paintRungProgress } from "../../../../../../src/cloudforest/features/table/views/playing-seat.mjs";

it("draws the current rung out of the model's target", () => {
	const progress = {};
	const bar = {
		hidden: true,
		querySelector: (selector) => (selector === "progress" ? progress : null),
	};
	paintRungProgress(bar, true, 3, 10);
	assert.equal(bar.hidden, false);
	assert.deepEqual(progress, { max: 10, value: 3 });
});
