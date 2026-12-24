// flushes the stepped board before selecting the first playable control.
import assert from "node:assert/strict";
import { it } from "node:test";
import { findSteppingBoardFocus } from "../../../../../../src/cloudforest/features/table/views/board-panel.mjs";

it("flushes the stepped board before selecting the first playable control", () => {
	const changes = [];
	const table = {
		classList: {
			remove: (name) => changes.push(["remove", name]),
			add: (name) => changes.push(["add", name]),
		},
		get offsetWidth() {
			changes.push(["flush"]);
			return 500;
		},
	};
	const first = { disabled: true },
		second = { disabled: false };
	assert.equal(
		findSteppingBoardFocus({
			table,
			panel: {},
			selectElements: () => [first, second],
			playable: (button) => !button.disabled,
		}),
		second,
	);
	assert.deepEqual(changes, [
		["remove", "is-board-stepping"],
		["flush"],
		["add", "is-board-stepping"],
	]);
});
