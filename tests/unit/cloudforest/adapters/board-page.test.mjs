// The second Pause control follows the table's supplied held state.
import assert from "node:assert/strict";
import { it } from "node:test";
import {
	bindPauseControls,
	paintLanternPressed,
} from "../../../../src/cloudforest/adapters/board-page.mjs";

it("keeps the lamp's pressed state in sync with pause and resume", () => {
	const attributes = [];
	bindPauseControls(
		{},
		{},
		{ setAttribute: (...pair) => attributes.push(pair) },
	);
	paintLanternPressed(true);
	paintLanternPressed(false);
	assert.deepEqual(attributes, [
		["aria-pressed", "true"],
		["aria-pressed", "false"],
	]);
});
