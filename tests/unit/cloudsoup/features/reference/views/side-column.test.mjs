import assert from "node:assert/strict";
import { it } from "node:test";
import { buildSideColumn } from "../../../../../../src/cloudsoup/features/reference/views/side-column.mjs";

it("draws the current area with the supplied masthead and original link", () => {
	const view = buildSideColumn({
		renderField: ({ text }) => text,
		renderLabelledWord: (key) => key,
		buildRelativeAddress: (_page, target) => target,
	});
	const markup = view.renderSideColumn(
		"home",
		[
			{
				area: { id: "storage", name: { text: "Storage" } },
				cycle: 3,
				isCurrentArea: true,
				destination: "home",
				services: [],
			},
		],
		"<h1>Soup</h1>",
	);
	assert.match(markup, /<h1>Soup<\/h1><div class="search-slot"/);
	assert.match(
		markup,
		/class="side-area is-current" data-area="storage" data-cycle="3".*href="home" aria-current="page".*Storage/,
	);
});
