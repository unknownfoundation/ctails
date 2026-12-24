// sets the selected answer way on both review table and mounted control.
import assert from "node:assert/strict";
import { it } from "node:test";
import { paintReviewAnswer } from "../../../../../../src/cloudforest/features/setup/views/address-opening.mjs";

it("sets the selected answer way on both review table and mounted control", () => {
	const table = { dataset: {} },
		dialog = {};
	const input = { checked: false };
	const select = (selector, scope) =>
		selector === 'input[name="answers"][value="aloud"]' && scope === dialog
			? input
			: undefined;
	assert.equal(
		paintReviewAnswer({ table, dialog, findElement: select, way: "aloud" }),
		input,
	);
	assert.equal(table.dataset.answers, "aloud");
	assert.equal(input.checked, true);
});
