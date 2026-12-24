// A Ladder review keeps the selected rung target in its playable position.
import assert from "node:assert/strict";
import { it } from "node:test";
import { buildLadderReviewPosition } from "../../../../src/cloudforest/pages/ladder-review.mjs";
import { initializePageInputs } from "../../../../src/cloudforest/pages/page-inputs.mjs";

it("keeps the addressed rung target at the ready hand", () => {
	initializePageInputs();
	const table = buildLadderReviewPosition(
		new URLSearchParams("state=choose&seats=2&height=5"),
	);
	assert.equal(table.phase, "choose");
	assert.equal(table.height, 5);
});
