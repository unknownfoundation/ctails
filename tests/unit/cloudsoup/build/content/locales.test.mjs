import assert from "node:assert/strict";
import { it } from "node:test";
import {
	renderLabelledWord,
	renderWord,
	readPageLocales,
} from "../../../../../src/cloudsoup/build/content/locales.mjs";

readPageLocales();

const NO_WORD_MISSING_PATTERN = /no word missing.word/;

it("marks a labelled word by its locale address", () => {
	assert.equal(
		renderLabelledWord("common.close", { tag: "button" }),
		'<button data-label="common.close">Close</button>',
	);
});

it("refuses a missing word before it reaches the page", () => {
	assert.throws(
		() => renderWord("missing.word"),
		new RegExp(NO_WORD_MISSING_PATTERN),
	);
});
