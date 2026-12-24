import assert from "node:assert/strict";
import { it } from "node:test";
import { buildNamedItems } from "../../../../../../src/cloudsoup/features/reference/views/named-items.mjs";

it("draws the supplied named part and preserves its current and legacy addresses", () => {
	const view = buildNamedItems({
		renderField: (field, { tag, attrs }) =>
			`<${tag}${attrs}>${field.text}</${tag}>`,
		buildDomId: (id) => id,
		renderLegacyId: (item) => ` id="${item.legacyId}"`,
		renderPartLines: () => "<p>definition</p>",
	});
	assert.equal(
		view.renderNamedItems(
			[{ id: "part", legacyId: "old", name: { text: "Part" }, lines: [] }],
			{
				at: "card",
				heading: "h4",
				after: () => "<p>after</p>",
			},
		),
		'<li class="pair" id="part"><h4 class="pair-name" id="old">Part</h4><div class="item-lines"><p>definition</p><p>after</p></div></li>',
	);
});
