import assert from "node:assert/strict";
import { it } from "node:test";
import { buildBoardQuestionView } from "../../../../../../src/cloudforest/features/table/views/build-board-question-view.mjs";

it("an unanswered spoken question draws its stem, clue, and Show control", () => {
	const render = buildBoardQuestionView({
		formatHtmlText: String,
		renderWords: (key) => key,
		renderButton: (action, label) => action.type + ":" + label,
		presentation: {
			readQuestion: () => ({
				service: null,
				phase: "question",
				timed: true,
				opening: {
					spoken: true,
					label: "common.show",
					action: { type: "show" },
				},
				marks: [],
				shownSuit: () => "leaf",
			}),
		},
		current: {
			id: "card",
			print: "low",
			page: { prompt: { ask: "Which?", clue: "Clue" } },
		},
		activeQuestion: { revealed: false, judged: false },
	});
	const question = render();
	assert.match(
		question.body,
		/<h2 class="ask" id="question-heading" tabindex="-1">Which\?<\/h2>/,
	);
	assert.match(question.body, /<p class="clue">Clue<\/p>/);
	assert.match(question.body, /data-label="hint.aloud"/);
	assert.equal(question.actions, "show:common.show");
	assert.equal(question.phase, "question");
});
