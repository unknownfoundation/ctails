import assert from "node:assert/strict";
import { it } from "node:test";
import {
	startQuizPage,
	readDurationMilliseconds,
	formatWord,
} from "../../../../src/cloudballoon/adapters/core.mjs";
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
	assert.equal(
		startQuizPage({
			params: { state: "state" },
			reviewQuery: new URLSearchParams("state=noscript"),
		}),
		false,
	);
	assert.equal(documentElement.className, "script-not-ready");
});
