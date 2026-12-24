// shares the translated suit key between printed and live cards.
import assert from "node:assert/strict";
import { it } from "node:test";
import { formatSuitWord } from "../../../../src/cloudforest/shared/suit-words.mjs";

it("shares the translated suit key between printed and live cards", () => {
	assert.equal(formatSuitWord("cone"), "suit.cone");
});
