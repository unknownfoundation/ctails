import assert from "node:assert/strict";
import { it } from "node:test";
import {
	initializeQuizPage,
	readDurationMs,
	say,
} from "../../../../src/cloudballoon/adapters/core.mjs";
import { supplyQuizDocument } from "../../../support/cloudballoon/browser-values.mjs";

it("guards no-script before reading page state and converts either CSS time unit", (test) => {
	const documentElement = {};
	const values = { "--seconds": " 0.24s ", "--milliseconds": "325ms" };
	supplyQuizDocument(test, {
		documentElement,
		css: { getPropertyValue: (key) => values[key] },
		words: { "test.label": "Choose {n}" },
	});
	assert.equal(readDurationMs("--seconds"), 240);
	assert.equal(readDurationMs("--milliseconds"), 325);
	assert.equal(say("test.label", { n: 2 }), "Choose 2");
	assert.throws(() => say("test.absent"), /Missing quiz word test.absent/);
	assert.equal(
		initializeQuizPage({
			params: { state: "state" },
			reviewQuery: new URLSearchParams("state=noscript"),
		}),
		false,
	);
	assert.equal(documentElement.className, "no-js");
});
