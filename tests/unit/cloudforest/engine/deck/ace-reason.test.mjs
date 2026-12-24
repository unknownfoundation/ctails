// distinguishes an omitted ace reason from an unknown one.
import assert from "node:assert/strict";
import { it } from "node:test";
import { resolveAceReasonWordKey } from "../../../../../src/cloudforest/engine/deck/ace-reason.mjs";

const UNKNOWN_FOREST_ACE_REASON_PATTERN = /Unknown Forest ace reason card/;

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
		new RegExp(UNKNOWN_FOREST_ACE_REASON_PATTERN),
	);
});
