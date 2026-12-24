// Collect displays the localized visible source supplied for the question.
import assert from "node:assert/strict";
import { it } from "node:test";
import { renderCollectBoard } from "../../../../../../src/cloudforest/features/table/views/collect-board.mjs";

it("includes the supplied difficulty and service in the question header", () => {
	const board = renderCollectBoard({
		state: "answer",
		difficulty: "Easy",
		service: "Amazon S3",
		words: (_key, { difficulty, service }) => `${service} / ${difficulty}`,
		question: ({ header }) => header,
	});
	assert.equal(
		board.question,
		'<p class="collect-question-source">Amazon S3 / Easy</p>',
	);
});
