import { STATIC_QUESTION_SCORE_WORD } from "../../../../../../src/cloudballoon/consts/quiz-vocabulary.mjs";
import assert from "node:assert/strict";
import { it } from "node:test";
import { buildReadingQuestion } from "../../../../../../src/cloudballoon/build/content/quiz/reading-question.mjs";

it("retains correct answer provenance at its delivered position and makes only the first card a live shell", () => {
	const question = {
		field: "quiz#q",
		choices: [
			{ text: "Wrong", is_right: false },
			{ text: "Right", is_right: true },
		],
	};
	const first = buildReadingQuestion(question, 0, 3);
	assert.deepEqual(first.counter, { n: 1, m: 3 });
	assert.deepEqual(first.correctChoices, [
		{ field: "quiz#q.choices[1].text", text: "Right" },
	]);
	assert.equal(first.isFirst, true);
	const second = buildReadingQuestion(question, 1, 3);
	assert.equal(second.position, 2);
	assert.equal(second.isFirst, false);
});

it("the reading score keeps its static word mark", () => {
	assert.equal(STATIC_QUESTION_SCORE_WORD, "question.score");
});
