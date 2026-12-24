// Check the reverse index and review membership published with the quiz.
import assert from "node:assert/strict";
import { it } from "node:test";

it("The catalogue preserves question membership and the review page uses its configured length", async () => {
	const {
		QUESTION_POOL: pool,
		DEFAULT_QUIZ_ROW: QUIZ,
		QUIZZES,
		REVIEW_QUESTIONS: QUESTIONS,
	} = await import("../../../../src/cloudballoon/pages/read-catalogue.mjs");
	const { SITE_CONFIG: CONFIG, REVIEW_CONFIG: REVIEW } = await import(
		"../../../../src/cloudballoon/pages/page-settings.mjs"
	);
	assert.equal(QUIZ.id, CONFIG.quiz);
	for (const quiz of QUIZZES.filter((quiz) => quiz.id !== "all")) {
		assert.deepEqual(
			quiz.ids,
			pool.parts[quiz.id].questions.map((question) => question.id),
			quiz.id,
		);
	}
	assert.ok(QUIZZES.some((quiz) => quiz.id === "all"));
	assert.equal(QUESTIONS.length, REVIEW.length);
	assert.equal(
		new Set(QUESTIONS.map((question) => question.id)).size,
		REVIEW.length,
	);
});
