// labels a held portrait without marking it as selected.
import assert from "node:assert/strict";
import { it } from "node:test";
import { paintPortraitOption } from "../../../../../../src/cloudforest/features/setup/views/setup-dialog.mjs";

it("labels a held portrait without marking it as selected", () => {
	const attrs = {};
	const option = {
		setAttribute: (name, value) => {
			attrs[name] = value;
		},
	};
	const owner = {};
	paintPortraitOption({
		findElement: () => owner,
		option,
		held: true,
		selected: false,
		title: "Hare belongs to player 2",
		owner: 2,
	});
	assert.equal(option.disabled, true);
	assert.equal(owner.textContent, 2);
	assert.deepEqual(attrs, {
		"aria-pressed": "false",
		"aria-label": "Hare belongs to player 2",
	});
});
