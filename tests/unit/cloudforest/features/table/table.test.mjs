// The public Table entry supplies the correct named part to composition.
import assert from "node:assert/strict";
import { it } from "node:test";
import { buildQuestionPart } from "../../../../../src/cloudforest/features/table/table.mjs";

it("returns the question part with the reading connected to its turn announcement", () => {
	const question = buildQuestionPart(
		{ chosen: 30, signals: [] },
		{
			renderWord: String,
			renderCountMark: String,
			renderClockReading: (seconds) => String(seconds),
		},
	);
	assert.ok(question.markup.includes('aria-describedby="question-turn"'));
});
