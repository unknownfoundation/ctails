import assert from "node:assert/strict";
import { it } from "node:test";
import {
	writeQuizDestination,
	buildQuizElement,
	readSittingSeed,
} from "../../../../../../src/cloudballoon/features/quiz/adapters/quiz-input.mjs";
import { supplyGlobals } from "../../../../../fixtures/cloudballoon/browser-values.mjs";

it("delivers the platform-generated seed and performs the supplied navigation and element creation", (test) => {
	const location = { href: "index.html" };
	const element = {};
	supplyGlobals(test, {
		crypto: {
			getRandomValues(values) {
				assert.equal(values.length, 1);
				values[0] = 1701;
				return values;
			},
		},
		document: {
			createElement(tag) {
				assert.equal(tag, "span");
				return element;
			},
		},
		location,
	});
	assert.equal(readSittingSeed(), 1701);
	assert.equal(buildQuizElement("span"), element);
	writeQuizDestination("../cloudsoup/index.html");
	assert.equal(location.href, "../cloudsoup/index.html");
});
