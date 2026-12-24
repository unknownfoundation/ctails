import assert from "node:assert/strict";
import { it } from "node:test";
import { paintRowOpen } from "../../../../../../src/cloudsoup/features/reference/views/row-disclosure-view.mjs";

it("keeps the row class and its control's expanded state in step", () => {
	const changes = [];
	const row = {
		classList: { toggle: (...args) => changes.push(args) },
		querySelector: () => ({ setAttribute: (...args) => changes.push(args) }),
	};
	paintRowOpen(row, true);
	paintRowOpen(row, false);
	assert.deepEqual(changes, [
		["is-open", true],
		["aria-expanded", "true"],
		["is-open", false],
		["aria-expanded", "false"],
	]);
});
