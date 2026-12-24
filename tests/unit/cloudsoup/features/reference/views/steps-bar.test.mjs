import assert from "node:assert/strict";
import { it } from "node:test";
import { renderCardNavigationBar } from "../../../../../../src/cloudsoup/features/reference/views/steps-bar.mjs";

const ID_NEXT_HREF_STORAGE_PATTERN =
	/id="next" href="storage\/second".*steps.next\[arrow-next\].*Second/;
const ID_PREV_PATTERN = /id="prev"/;

it("keeps one Next link when a card has no Previous destination", () => {
	const area = { id: "storage" };
	const current = {
		at: "first",
		area,
		card: { group: "object" },
		steps: {
			next: {
				area,
				card: { id: "second", group: "object", shortName: { text: "Second" } },
			},
		},
	};
	const markup = renderCardNavigationBar(current, {
		buildRelativeAddress: (_at, to) => to,
		buildCardPagePath: (id, name) => `${id}/${name}`,
		renderField: ({ text }) => text,
		renderWord: (word) => word,
		renderLabelledWord: (word) => word,
		drawing: (name) => `[${name}]`,
	});
	assert.match(markup, ID_NEXT_HREF_STORAGE_PATTERN);
	assert.doesNotMatch(markup, ID_PREV_PATTERN);
});
