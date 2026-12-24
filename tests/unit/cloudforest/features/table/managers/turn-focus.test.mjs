// falls through a disabled hand card to the usable draw action.
import assert from "node:assert/strict";
import { it } from "node:test";
import { applyTableActionFocus } from "../../../../../../src/cloudforest/features/table/managers/turn-focus.mjs";

it("falls through a disabled hand card to the usable draw action", () => {
	const deck = { disabled: false };
	const card = { disabled: true };
	const focused = [];
	applyTableActionFocus(
		{},
		{
			table: { querySelectorAll: () => [card], ownerDocument: {} },
			drawButton: deck,
			action: "resume",
			pickSelector: ".pick",
			focusTarget: "deck",
			isVisiblePlayTarget: (target) => !target.disabled,
			applyPlayFocus: (target) => focused.push(target),
		},
	);
	assert.deepEqual(focused, [deck]);
});
