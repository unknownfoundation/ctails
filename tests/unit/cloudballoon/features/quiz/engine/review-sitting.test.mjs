import assert from "node:assert/strict";
import { it } from "node:test";
import { playReviewSitting } from "../../../../../../src/cloudballoon/features/quiz/engine/review-sitting.mjs";
import {
	question,
	rules,
} from "../../../../../support/cloudballoon/fixtures.mjs";

it("replays the chosen misses and leaves every other question right", () => {
	const questions = [question("first"), question("second")];
	const result = playReviewSitting(questions, "storage", rules, [0]);
	assert.equal(result.right, 1);
	assert.deepEqual(
		result.missed.map(({ id, outcome }) => [id, outcome]),
		[["first", "wrong"]],
	);
	assert.deepEqual(result.timed, []);
	assert.equal(playReviewSitting(questions, "storage", rules, []).summit, true);
});
