// distinguishes an omitted ace reason from an unknown one.
import assert from "node:assert/strict";
import { it } from "node:test";
import { resolveAceReasonWordKey } from "../../../../../src/cloudforest/engine/deck/ace-reason.mjs";

it("distinguishes an omitted ace reason from an unknown one", () => {
	assert.equal(resolveAceReasonWordKey({}), null);
	assert.equal(
		resolveAceReasonWordKey({ ace_reason: "figure" }),
		"card.aceReason.figure",
	);
	assert.equal(
		resolveAceReasonWordKey({ ace_reason: "deep-explain-line" }),
		"card.aceReason.deepExplainLine",
	);
	assert.throws(
		() => resolveAceReasonWordKey({ ace_reason: "card" }),
		/Unknown Forest ace reason card/,
	);
});
