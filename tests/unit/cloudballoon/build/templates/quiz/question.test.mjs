import assert from "node:assert/strict";
import { it } from "node:test";
import { renderQuestion } from "../../../../../../src/cloudballoon/build/templates/quiz/question.mjs";

it("draws the timer only on the supplied live shell and keeps correct answers in reading order", () => {
	const labels = {
		"question.progress": "{counter} {mark} {score}",
		"answer.line": "{label} {answers}",
		"answer.list": "{first}, {next}",
	};
	const model = {
		position: 1,
		counter: {},
		score: {},
		progressFill: {},
		isFirst: true,
		correctChoices: [
			{ field: "record.1", text: "First" },
			{ field: "record.2", text: "Second" },
		],
	};
	const input = {
		model,
		view: {
			stem: "Pick the service",
			choices: "<li>First</li><li>Second</li>",
			pickCount: "Pick two",
		},
		renderMasthead: () => "<header></header>",
		renderLabelledWord: (key) => key,
		renderWord: (key) => labels[key] ?? key,
	};
	const first = renderQuestion(input);
	assert.match(first, /id="question-time"/);
	assert.match(first, /aria-describedby="question-1-progress question-time"/);
	assert.match(
		first,
		/<span data-field="record.1">First<\/span>, <span data-field="record.2">Second<\/span>/,
	);
	const later = renderQuestion({
		...input,
		model: { ...model, isFirst: false, position: 2 },
	});
	assert.doesNotMatch(later, /id="question-time"/);
	assert.match(later, /aria-describedby="question-2-progress"/);
});
