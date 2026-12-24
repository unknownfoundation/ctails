// A Ladder review keeps the selected rung target in its playable position.
import assert from "node:assert/strict";
import { it } from "node:test";
import { buildLadderReviewPosition } from "../../../../../src/cloudforest/build/review-states/ladder-review.mjs";
import { startPageInputs } from "../../../../../src/cloudforest/build/page-inputs.mjs";

it("keeps the addressed rung target at the ready hand", () => {
	startPageInputs();
	const table = buildLadderReviewPosition(
		new URLSearchParams("state=choose&seats=2&height=5"),
	);
	assert.equal(table.phase, "choose");
	assert.equal(table.height, 5);
});
