import assert from "node:assert/strict";
import { it } from "node:test";
import { prepareQuestionPool } from "../../../../../../src/cloudballoon/features/quiz/engine/question-pool.mjs";

it("excludes areas without eligible questions and preserves catalogue ordering for the remaining rows", () => {
	const catalogue = {
		quizzes: ["all", "compute", "storage"].map((id) => ({ id })),
	};
	const area = (id, correctCount) => ({
		id,
		name: id,
		questions: [
			{
				id: id + "-one",
				choices: Array.from({ length: correctCount }, () => ({
					is_right: true,
				})),
			},
		],
	});
	const areas = [area("storage", 2), area("compute", 1)];
	const single = prepareQuestionPool(catalogue, areas, false, "storage");
	assert.deepEqual(single.pool.rows, ["compute"]);
	assert.deepEqual(
		single.unlistedFields.map(({ id }) => id),
		["storage"],
	);
	assert.equal(single.QUIZ.id, "compute");
	const both = prepareQuestionPool(catalogue, areas, true, "storage");
	assert.deepEqual(both.pool.rows, ["all", "compute", "storage"]);
	assert.deepEqual(
		both.QUIZZES.map(({ questionCount }) => questionCount),
		[2, 1, 1],
	);
	assert.equal(both.QUIZ.id, "storage");
});
