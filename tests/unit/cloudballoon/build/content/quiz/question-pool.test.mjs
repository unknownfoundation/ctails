import assert from "node:assert/strict";
import { it } from "node:test";
import { buildQuestionPool } from "../../../../../../src/cloudballoon/build/content/quiz/question-pool.mjs";

it("offers both one-answer and two-answer questions in catalogue order", () => {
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
	const both = buildQuestionPool({
		catalogue,
		areaFiles: areas,
		defaultArea: "storage",
	});
	assert.deepEqual(both.pool.rows, ["all", "compute", "storage"]);
	assert.deepEqual(
		both.quizzes.map(({ questionCount }) => questionCount),
		[2, 1, 1],
	);
	assert.equal(both.quiz.id, "storage");
	assert.deepEqual(both.unlistedFields, []);
	assert.deepEqual(
		both.pool.areas.map(({ ids }) => ids),
		[["storage-one"], ["compute-one"]],
	);
});
