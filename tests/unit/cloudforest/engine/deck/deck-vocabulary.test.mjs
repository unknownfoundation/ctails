// reads the physical suit from current and legacy exports.
import assert from "node:assert/strict";
import { it } from "node:test";
import {
	requireCardChoiceLabel,
	readCardSuit,
} from "../../../../../src/cloudforest/engine/deck/deck-vocabulary.mjs";

const MISSING_CHOICE_LABEL_PATTERN = /Missing choice label for a on c/;

it("reads the physical suit from current and legacy exports", () => {
	assert.equal(readCardSuit({ suit: "which", kind: "what" }), "which");
	assert.equal(readCardSuit({ kind: "when" }), "when");
	assert.equal(
		requireCardChoiceLabel({ id: "c", choiceLabels: { a: "Lambda" } }, "a"),
		"Lambda",
	);
	assert.throws(
		() => requireCardChoiceLabel({ id: "c", choiceLabels: {} }, "a"),
		new RegExp(MISSING_CHOICE_LABEL_PATTERN),
	);
});
