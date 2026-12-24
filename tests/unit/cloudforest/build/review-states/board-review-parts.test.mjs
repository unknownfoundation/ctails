// Collection, Ladder and Flash keep separate review parts even with no admitted position.
import assert from "node:assert/strict";
import { it } from "node:test";
import { buildBoardReviewParts } from "../../../../../src/cloudforest/build/review-states/board-review-parts.mjs";

it("excludes a rules-page address and a Setup step from the review packs", () => {
	const parts = buildBoardReviewParts([
		{
			state: "game=ladder&state=choose",
			page: "cloudforest/rules-ladder.html",
		},
		{ state: "game=flash&state=pick&step=2", page: "cloudforest/index.html" },
	]);
	assert.deepEqual(
		parts,
		Object.fromEntries(
			["collect", "ladder", "flash"].map((game) => [
				"review-" + game,
				{ fields: {}, positions: {} },
			]),
		),
	);
});
