import assert from "node:assert/strict";
import { it } from "node:test";
import { renderQuestion } from "../../../../../../src/cloudballoon/build/templates/quiz/question.mjs";

const ARIA_DESCRIBEDBY_QUESTION_PROGRESS_PATTERN =
	/aria-describedby="question-1-progress question-time"/;

const SPAN_DATA_FIELD_RECORD_PATTERN =
	/<span data-field="record.1">First<\/span>, <span data-field="record.2">Second<\/span>/;

const ID_QUESTION_TIME_PATTERN = /id="question-time"/;

const ARIA_DESCRIBEDBY_QUESTION_PROGRESS_EXPRESSION =
	/aria-describedby="question-2-progress"/;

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
	assert.match(first, ID_QUESTION_TIME_PATTERN);
	assert.match(first, ARIA_DESCRIBEDBY_QUESTION_PROGRESS_PATTERN);
	assert.match(first, SPAN_DATA_FIELD_RECORD_PATTERN);
	const later = renderQuestion({
		...input,
		model: { ...model, isFirst: false, position: 2 },
	});
	assert.doesNotMatch(later, ID_QUESTION_TIME_PATTERN);
	assert.match(later, ARIA_DESCRIBEDBY_QUESTION_PROGRESS_EXPRESSION);
});
