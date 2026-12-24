import assert from "node:assert/strict";
import { it } from "node:test";
import { buildSideColumn } from "../../../../../../src/cloudsoup/features/reference/views/side-column.mjs";

const CLASS_SIDE_AREA_CURRENT_PATTERN =
	/class="side-area is-current" data-area="storage" data-cycle="3".*href="home" aria-current="page".*Storage/;

const H1_SOUP_DIV_CLASS_PATTERN = /<h1>Soup<\/h1><div class="search-slot"/;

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
	assert.match(markup, H1_SOUP_DIV_CLASS_PATTERN);
	assert.match(markup, CLASS_SIDE_AREA_CURRENT_PATTERN);
});
