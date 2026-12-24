// Check the reverse index and review membership published with the quiz.
import assert from "node:assert/strict";
import { it } from "node:test";

it("The catalogue preserves question membership and the review page uses its configured length", async () => {
	const {
		questionPool: pool,
		defaultQuizRow: quiz,
		quizzes,
		reviewQuestions: QUESTIONS,
	} = await import(
		"../../../../../src/cloudballoon/build/content/read-catalogue.mjs"
	);
	const { siteConfig: CONFIG, reviewConfig: REVIEW } = await import(
		"../../../../../src/cloudballoon/build/content/page-settings.mjs"
	);
	assert.equal(quiz.id, CONFIG.quiz);
	for (const currentQuiz of quizzes.filter(
		(observedQuiz) => observedQuiz.id !== "all",
	)) {
		assert.deepEqual(
			currentQuiz.ids,
			pool.parts[currentQuiz.id].questions.map((question) => question.id),
			currentQuiz.id,
		);
	}
	assert.ok(quizzes.some((currentQuiz) => currentQuiz.id === "all"));
	assert.equal(QUESTIONS.length, REVIEW.lengthCount);
	assert.equal(
		new Set(QUESTIONS.map((question) => question.id)).size,
		REVIEW.lengthCount,
	);
});
