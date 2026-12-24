// A Flash review starts in the addressed board phase with the requested seats.
import assert from "node:assert/strict";
import { it } from "node:test";
import { buildFlashReviewPosition } from "../../../../src/cloudforest/pages/flash-review.mjs";
import { initializePageInputs } from "../../../../src/cloudforest/pages/page-inputs.mjs";

it("prepares a clean pick board for the requested two seats", () => {
	initializePageInputs();
	const table = buildFlashReviewPosition(
		new URLSearchParams("state=pick&seats=2"),
	);
	assert.equal(table.phase, "choose");
	assert.equal(table.seats.length, 2);
	assert.equal(table.question, null);
});
