import assert from "node:assert/strict";
import { it } from "node:test";
import { buildBoardQuestionView } from "../../../../../../src/cloudforest/features/table/views/build-board-question-view.mjs";

const H2_CLASS_ASK_ID_PATTERN =
	/<h2 class="ask" id="question-heading" tabindex="-1">Which\?<\/h2>/;

const CLASS_CLUE_CLUE_PATTERN = /<p class="clue">Clue<\/p>/;

const DATA_LABEL_HINT_ALOUD_PATTERN = /data-label="hint.aloud"/;

it("an unanswered spoken question draws its stem, clue, and Show control", () => {
	const render = buildBoardQuestionView({
		formatHtmlText: String,
		renderWords: (key) => key,
		renderButton: ({ action, label }) => `${action.type}:${label}`,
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
	assert.match(question.body, H2_CLASS_ASK_ID_PATTERN);
	assert.match(question.body, CLASS_CLUE_CLUE_PATTERN);
	assert.match(question.body, DATA_LABEL_HINT_ALOUD_PATTERN);
	assert.equal(question.actions, "show:common.show");
	assert.equal(question.phase, "question");
});
