// A gallery action matches every addressed field of an engine move.
import assert from "node:assert/strict";
import { it } from "node:test";
import { findReviewAction } from "../../../../../src/cloudforest/build/review-states/review-position.mjs";

it("finds the named card even when a different play comes first", () => {
	const moves = [
		{ type: "play", id: "old" },
		{ type: "play", id: "current" },
	];
	assert.equal(findReviewAction(moves, "play", { id: "current" }), moves[1]);
	assert.equal(findReviewAction(moves, "draw", {}), undefined);
});
