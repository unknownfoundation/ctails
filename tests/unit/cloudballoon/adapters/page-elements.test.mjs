import assert from "node:assert/strict";
import { it } from "node:test";
import { buildQuizElement } from "../../../../src/cloudballoon/adapters/page-elements.mjs";
import { supplyGlobals } from "../../../fixtures/cloudballoon/browser-values.mjs";

it("creates the supplied element", (test) => {
	const element = {};
	supplyGlobals(test, {
		document: {
			createElement(tag) {
				assert.equal(tag, "span");
				return element;
			},
		},
	});
	assert.equal(buildQuizElement("span"), element);
});
