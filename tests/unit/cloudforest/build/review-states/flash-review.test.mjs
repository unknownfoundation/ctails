// A Flash review starts in the addressed board phase with the requested seats.
import assert from "node:assert/strict";
import { it } from "node:test";
import { readPageInputs } from "../../../../../src/cloudforest/build/page-inputs.mjs";
import { buildFlashReviewPosition } from "../../../../../src/cloudforest/build/review-states/flash-review.mjs";

it("prepares a clean pick board for the requested two seats", () => {
	readPageInputs();
	const table = buildFlashReviewPosition(
		new URLSearchParams("state=your-turn&seats=2"),
	);
	assert.equal(table.phase, "choose");
	assert.equal(table.seats.length, 2);
	assert.equal(table.question, null);
});
