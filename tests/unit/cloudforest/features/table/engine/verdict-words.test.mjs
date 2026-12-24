import assert from "node:assert/strict";
import { it } from "node:test";
import { resolveVerdictWord } from "../../../../../../src/cloudforest/features/table/engine/verdict-words.mjs";

it("uses the same verdict words for each answer mode", () => {
	assert.equal(resolveVerdictWord("wrong", "aloud"), "verdict.missed");
	assert.equal(resolveVerdictWord("wrong", "pick"), "verdict.wrong");
	assert.equal(resolveVerdictWord("right", "aloud"), "verdict.right");
	assert.equal(resolveVerdictWord("late", "pick"), "verdict.noAnswer");
});
