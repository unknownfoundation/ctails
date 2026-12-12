// A source link looks the same wherever Balloon draws it: the stylesheet built for the product holds the family's rules for
// the link and no rule of the product's own that restyles it inside some other part of the page.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

const BUILT_STYLESHEET = "../../../dist/cloudballoon/cloudballoon.css";
const RULE_ABOUT_SOURCE_LINK =
	/([^{}]*\.source-link(?![-\w])[^{}]*)\{[^{}]*\}/g;
// a selector that names the link after an ancestor, as a rule for the link inside the end report's missed list would
const LINK_INSIDE_AN_ANCESTOR = /[\w\])-]\s+\.source-link(?![-\w])/;

describe("The source link in the built Cloud Balloon stylesheet", () => {
	it("is restyled by no rule that names it inside another part of the page", () => {
		const css = readFileSync(
			new URL(BUILT_STYLESHEET, import.meta.url),
			"utf8",
		).replace(/\/\*[\s\S]*?\*\//g, " ");
		const selectors = [...css.matchAll(RULE_ABOUT_SOURCE_LINK)].map(
			([, selector]) => selector.trim(),
		);
		assert.ok(
			selectors.includes(".source-link"),
			"the family's own rule for the link is in the stylesheet",
		);
		assert.deepEqual(
			selectors.filter((selector) => LINK_INSIDE_AN_ANCESTOR.test(selector)),
			[],
		);
	});
});
