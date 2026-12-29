// Review faces exercise the longest authored text by visible code-point length.
import assert from "node:assert/strict";
import { it } from "node:test";
import { selectReviewFaces } from "../../../../../src/cloudforest/build/review-states/review-faces.mjs";

it("chooses the two longest text faces and preserves configured faces", () => {
	const forest = {
		cards: [{ id: "alpha" }, { id: "beta" }],
		pages: {
			alpha: { prompt: { clue: "🌲🌲" }, explanation: "Longer text" },
			beta: { prompt: { clue: "oak" }, explanation: "Short" },
		},
	};
	assert.deepEqual(selectReviewFaces(forest, { hero: "other" }), {
		hero: "other",
		"long-clue": "beta",
		"longest-explanation": "alpha",
	});
});
