// The public Table entry supplies the correct named part to composition.
import assert from "node:assert/strict";
import { it } from "node:test";
import { startBoardPage } from "../../../../../src/cloudforest/adapters/board-page.mjs";
import {
	bindQuestionWindowElements,
	buildQuestionPart,
	isTableLayerOpen,
} from "../../../../../src/cloudforest/features/table/table.mjs";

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

it("returns a boolean for each open or closed table layer", (t) => {
	const table = { dataset: {} };
	const question = { hidden: true };
	const previous = globalThis.document;
	t.after(() => {
		globalThis.document = previous;
	});
	globalThis.document = { documentElement: {}, getElementById: () => table };
	startBoardPage({ params: {} });
	bindQuestionWindowElements(question);
	assert.equal(isTableLayerOpen(), false);
	table.dataset.cover = "pause";
	assert.equal(isTableLayerOpen(), true);
	delete table.dataset.cover;
	question.hidden = false;
	assert.equal(isTableLayerOpen(), true);
	question.hidden = true;
	assert.equal(isTableLayerOpen(), false);
});
