import assert from "node:assert/strict";
import { it } from "node:test";
import { renderCardNavigationBar } from "../../../../../../src/cloudsoup/features/reference/views/steps-bar.mjs";

const ID_NEXT_HREF_STORAGE_PATTERN =
	/id="next" href="storage\/second".*steps.next\[arrow-next\].*Second/;

const ID_PREV_PATTERN = /id="prev"/;

const ID_NEXT_PATTERN = /id="next"/;

const step = (text) => ({
	href: `storage/${text.toLowerCase()}`,
	contextName: null,
	shortName: { text },
});

const renderSteps = (steps) =>
	renderCardNavigationBar(steps, {
		renderField: ({ text }) => text,
		renderWord: (word) => word,
		renderLabelledWord: (word) => word,
		renderDrawing: (name) => `[${name}]`,
	});

it("keeps one Next link when a card has no Previous destination", () => {
	const markup = renderSteps({ previous: null, next: step("Second") });
	assert.match(markup, ID_NEXT_HREF_STORAGE_PATTERN);
	assert.doesNotMatch(markup, ID_PREV_PATTERN);
});

it("leaves Next out after the last card and shows both links between two cards", () => {
	const last = renderSteps({ previous: step("First"), next: null });
	assert.match(last, ID_PREV_PATTERN);
	assert.doesNotMatch(last, ID_NEXT_PATTERN);
	const middle = renderSteps({ previous: step("First"), next: step("Third") });
	assert.match(middle, ID_PREV_PATTERN);
	assert.match(middle, ID_NEXT_PATTERN);
});
