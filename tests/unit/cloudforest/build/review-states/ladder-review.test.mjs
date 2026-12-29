// A Ladder review keeps the selected rung target in its playable position.
import assert from "node:assert/strict";
import { it } from "node:test";
import { readPageInputs } from "../../../../../src/cloudforest/build/page-inputs.mjs";
import { buildLadderReviewPosition } from "../../../../../src/cloudforest/build/review-states/ladder-review.mjs";

it("keeps the addressed rung target at the ready hand", () => {
	readPageInputs();
	const table = buildLadderReviewPosition(
		new URLSearchParams("state=your-turn&seats=2&rungs=5"),
	);
	assert.equal(table.phase, "choose");
	assert.equal(table.height, 5);
});
