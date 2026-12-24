// The second Pause control follows the table's supplied held state.
import assert from "node:assert/strict";
import { it } from "node:test";
import {
	pausedIs,
	setPauseControls,
} from "../../../src/cloudforest/board-page.mjs";

it("keeps the lamp's pressed state in sync with pause and resume", () => {
	const attributes = [];
	setPauseControls(
		{},
		{},
		{ setAttribute: (...pair) => attributes.push(pair) },
	);
	pausedIs(true);
	pausedIs(false);
	assert.deepEqual(attributes, [
		["aria-pressed", "true"],
		["aria-pressed", "false"],
	]);
});
