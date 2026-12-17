// No control carries a dashed line in any state or mode: a source link's rules, built into each of the four sites, draw
// only solid lines, the forced-colours ones included.
import assert from "node:assert/strict";
import {
	readBuiltSourceLinkStyles,
	SOURCE_LINK_STYLESHEETS,
} from "./read-built-source-link-styles.mjs";
import { describe, it } from "node:test";

const RULE_ABOUT_SOURCE_LINK =
	/([^{}]*\.(?:source-link|section-source)\b[^{}]*)\{([^{}]*)\}/g;
const DASHED_LINE = /\b(?:dashed|dotted)\b/;
// the family's rules for a link in the active state, the hover state and the focus ring, besides its resting rules
const STATES_OF_A_LINK = [":hover", ":active", ":focus-visible"];

describe("The lines of a source link", () => {
	for (const [site, paths] of Object.entries(SOURCE_LINK_STYLESHEETS)) {
		it("are solid in every state and mode in the built " + site, () => {
			const rules = [
				...readBuiltSourceLinkStyles(paths).matchAll(RULE_ABOUT_SOURCE_LINK),
			].map(([, selector, body]) => ({ selector: selector.trim(), body }));
			for (const state of STATES_OF_A_LINK) {
				assert.ok(
					rules.some((rule) => rule.selector.includes(state)),
					site + " builds a rule for a link in " + state,
				);
			}
			assert.deepEqual(
				rules
					.filter((rule) => DASHED_LINE.test(rule.body))
					.map((rule) => rule.selector),
				[],
			);
		});
	}
});
