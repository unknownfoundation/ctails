// finds the remounted choice for the same seat and name.
import assert from "node:assert/strict";
import { it } from "node:test";
import { findQuestionFocus } from "../../../../../../src/cloudforest/features/table/adapters/question-controls.mjs";

it("finds the remounted choice for the same seat and name", () => {
	const make = (seat, disabled = false) => ({
		disabled,
		matches: () => false,
		getAttribute: () => "Keep",
		closest: () => ({ dataset: { p: seat } }),
	});
	const wanted = make("b");
	const controls = [make("a"), make("b", true), wanted];
	assert.equal(
		findQuestionFocus({}, () => controls, '["b","Keep"]'),
		wanted,
	);
});
