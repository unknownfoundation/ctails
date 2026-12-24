import assert from "node:assert/strict";
import { it } from "node:test";
import { resolveConditionReference } from "../../../../../src/cloudsoup/build/content/condition-reference.mjs";

const DOES_NOT_END_TEXT_PATTERN = /does not end in \.text/;

it("keeps the value's address and replaces the final field name", () => {
	assert.equal(
		resolveConditionReference({ ref: "table.text.cells[0].text" }),
		"table.text.cells[0].condition",
	);
});

it("refuses a value whose reference names a field other than text", () => {
	assert.throws(
		() => resolveConditionReference({ ref: "table.cells[0].label" }),
		new RegExp(DOES_NOT_END_TEXT_PATTERN),
	);
});
