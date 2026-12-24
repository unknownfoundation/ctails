import assert from "node:assert/strict";
import { it } from "node:test";
import { readQuizElements } from "../../../../../../src/cloudballoon/features/quiz/adapters/quiz-elements.mjs";
import { supplyGlobals } from "../../../../../fixtures/cloudballoon/browser-values.mjs";

it("reads all question cards in page order and the report as distinct controls", (test) => {
	const first = {};
	const second = {};
	const end = {};
	supplyGlobals(test, {
		document: {
			querySelectorAll: (selector) =>
				selector === ".question" ? [first, second] : [end],
			querySelector: (selector) => (selector === "#end" ? end : first),
		},
	});
	const elements = readQuizElements();
	assert.deepEqual(elements.questionCards, [first, second]);
	assert.equal(elements.questionCards[0], first);
	assert.equal(elements.questionCards[1], second);
	assert.equal(elements.end, end);
});
