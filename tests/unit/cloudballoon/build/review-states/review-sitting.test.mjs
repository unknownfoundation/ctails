import assert from "node:assert/strict";
import { it } from "node:test";
import { buildReviewSittingReport } from "../../../../../src/cloudballoon/build/review-states/review-sitting.mjs";
import {
	question,
	rules,
} from "../../../../fixtures/cloudballoon/quiz-fixtures.mjs";

it("replays the chosen misses and leaves every other question right", () => {
	const questions = [question("first"), question("second")];
	const result = buildReviewSittingReport({
		questions,
		scope: "storage",
		rules,
		misses: [0],
	});
	assert.equal(result.right, 1);
	assert.deepEqual(
		result.missed.map(({ id, outcome }) => [id, outcome]),
		[["first", "wrong"]],
	);
	assert.deepEqual(result.timed, []);
	assert.equal(
		buildReviewSittingReport({ questions, scope: "storage", rules, misses: [] })
			.summit,
		true,
	);
});
