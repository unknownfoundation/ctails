import assert from "node:assert/strict";
import { it } from "node:test";
import { prepareReadingQuestion } from "../../../../../../src/cloudballoon/features/quiz/managers/reading-question.mjs";

it("retains correct answer provenance at its delivered position and makes only the first card a live shell", () => {
	const question = {
		field: "quiz#q",
		choices: [
			{ text: "Wrong", is_right: false },
			{ text: "Right", is_right: true },
		],
	};
	const first = prepareReadingQuestion(question, 0, 3);
	assert.deepEqual(first.counter, { n: 1, m: 3 });
	assert.deepEqual(first.correctChoices, [
		{ field: "quiz#q.choices[1].text", text: "Right" },
	]);
	assert.equal(first.isFirst, true);
	const second = prepareReadingQuestion(question, 1, 3);
	assert.equal(second.position, 2);
	assert.equal(second.isFirst, false);
});
