import assert from "node:assert/strict";
import { it } from "node:test";
import { buildQuestionPool } from "../../../../../../src/cloudballoon/build/content/quiz/question-pool.mjs";

it("excludes areas without eligible questions and preserves catalogue ordering for the remaining rows", () => {
	const catalogue = {
		quizzes: ["all", "compute", "storage"].map((id) => ({ id })),
	};
	const area = (id, correctCount) => ({
		id,
		name: id,
		questions: [
			{
				id: `${id}-one`,
				choices: Array.from({ length: correctCount }, () => ({
					is_right: true,
				})),
			},
		],
	});
	const areas = [area("storage", 2), area("compute", 1)];
	const single = buildQuestionPool({
		catalogue,
		areaFiles: areas,
		shouldOfferTwoAnswerQuestions: false,
		defaultArea: "storage",
	});
	assert.deepEqual(single.pool.rows, ["compute"]);
	assert.deepEqual(
		single.unlistedFields.map(({ id }) => id),
		["storage"],
	);
	assert.equal(single.quiz.id, "compute");
	const both = buildQuestionPool({
		catalogue,
		areaFiles: areas,
		shouldOfferTwoAnswerQuestions: true,
		defaultArea: "storage",
	});
	assert.deepEqual(both.pool.rows, ["all", "compute", "storage"]);
	assert.deepEqual(
		both.quizzes.map(({ questionCount }) => questionCount),
		[2, 1, 1],
	);
	assert.equal(both.quiz.id, "storage");
});
