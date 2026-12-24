import assert from "node:assert/strict";
import { it } from "node:test";
import { reviewState } from "../../../../src/cloudballoon/adapters/address.mjs";
import { writeQuizPageBindings } from "../../../../src/cloudballoon/adapters/page-elements.mjs";
import { formatWord } from "../../../../src/cloudballoon/adapters/script-words.mjs";
import { readDurationMilliseconds } from "../../../../src/cloudballoon/adapters/token-reads.mjs";
import { supplyQuizDocument } from "../../../fixtures/cloudballoon/browser-values.mjs";

const MISSING_QUIZ_WORD_TEST_PATTERN = /Missing quiz word test.absent/;

it("guards no-script before reading page state and converts either CSS time unit", (test) => {
	const documentElement = {};
	const values = { "--seconds": " 0.24s ", "--milliseconds": "325ms" };
	supplyQuizDocument(test, {
		documentElement,
		css: { getPropertyValue: (key) => values[key] },
		words: { "test.label": "Choose {n}" },
	});
	assert.equal(readDurationMilliseconds("--seconds"), 240);
	assert.equal(readDurationMilliseconds("--milliseconds"), 325);
	assert.equal(formatWord("test.label", { n: 2 }), "Choose 2");
	assert.throws(
		() => formatWord("test.absent"),
		new RegExp(MISSING_QUIZ_WORD_TEST_PATTERN),
	);
	writeQuizPageBindings({
		params: { state: "state" },
		reviewQuery: new URLSearchParams("state=noscript"),
	});
	assert.equal(reviewState, "noscript");
	assert.equal(documentElement.className, "script-not-ready");
});
