import assert from "node:assert/strict";
import { it } from "node:test";
import { isLocaleWord } from "../../../../check/locales/is-locale-word.mjs";

it("recognizes plain text and plural words without treating keyed records as words", () => {
	assert.equal(isLocaleWord("Skip"), true);
	assert.equal(isLocaleWord(""), true);
	assert.equal(isLocaleWord({ one: "one card", other: "cards" }), true);
	assert.equal(isLocaleWord({ later: "Next period" }), false);
	assert.equal(isLocaleWord(4), false);
	assert.equal(isLocaleWord([]), false);
	assert.ok(!isLocaleWord(null));
});
