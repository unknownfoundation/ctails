// finds the remounted choice for the same seat and name.
import assert from "node:assert/strict";
import { it } from "node:test";
import { readQuestionFocus } from "../../../../../../src/cloudforest/features/table/adapters/question-controls.mjs";

it("finds the remounted choice for the same seat and name", () => {
	const make = (seat, disabled = false) => ({
		disabled,
		matches: () => false,
		getAttribute: () => "Keep",
		closest: () => ({ dataset: { seat: seat } }),
	});
	const wanted = make("b");
	const controls = [make("a"), make("b", true), wanted];
	assert.equal(
		readQuestionFocus({}, () => controls, '["b","Keep"]'),
		wanted,
	);
});
