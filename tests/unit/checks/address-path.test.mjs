// The rule of a text that is the path of its own link's address: what the path of an address is, and when a marked
// element's text is accepted or refused. The two checks that read the mark (texts, pseudo-locale) share this rule.
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
	ADDRESS_PATH_MARK,
	findAddressPathProblem,
} from "../../../scripts/check/texts/address-path.mjs";

import { buildSourceAddressLabel as sourceAddressLabel } from "../../../src/shared/lib/source-address-label.mjs";

const ADDRESS = "https://docs.aws.amazon.com/efs/latest/ug/features.html";
const PATH = "docs.aws.amazon.com/…/features.html";
const link = (attributes) => ({
	type: "element",
	name: "a",
	attributes,
	children: [],
});

describe("address path", () => {
	it("is named data-address-path", () => {
		assert.equal(ADDRESS_PATH_MARK, "data-address-path");
	});

	it("is the address without its scheme, its query and its fragment, shortened between the host and the tail", () => {
		assert.equal(sourceAddressLabel(ADDRESS), PATH);
		assert.equal(sourceAddressLabel(ADDRESS + "?view=full#billing"), PATH);
		assert.equal(
			sourceAddressLabel("https://aws.amazon.com/efs/pricing/"),
			"aws.amazon.com/…/pricing/",
		);
		assert.equal(
			sourceAddressLabel("https://aws.amazon.com/efs/"),
			"aws.amazon.com/efs/",
		);
		assert.equal(
			sourceAddressLabel("https://docs.aws.amazon.com"),
			"docs.aws.amazon.com/",
		);
	});

	it("is nothing for a relative address or one that is no web address", () => {
		for (const href of [
			"../terms/index.html",
			"/efs/latest",
			"mailto:a@b.test",
			"",
			"not an address",
		]) {
			assert.equal(sourceAddressLabel(href), null, href);
		}
	});

	it("accepts the text that equals the path of the link’s own href", () => {
		assert.equal(
			findAddressPathProblem(link({ href: ADDRESS + "#billing" }), PATH),
			null,
		);
	});

	it("refuses a text that differs from the path, by a letter or by an addition", () => {
		for (const seen of [
			"/efs/latest/ug/feature.html",
			PATH + " extra",
			PATH + " (opens a new tab)",
			"",
			"AWS page",
		]) {
			assert.equal(
				findAddressPathProblem(link({ href: ADDRESS }), seen),
				`shows "${seen}" for the abbreviated address of its href, which is "${PATH}"`,
				seen,
			);
		}
	});

	it("refuses the mark on an element with no href, or an empty one", () => {
		for (const attributes of [{}, { href: "" }]) {
			assert.match(
				findAddressPathProblem(link(attributes), PATH),
				/carries data-address-path on an element with no href/,
			);
		}
	});

	it("refuses an href that is no web address with a path to show", () => {
		assert.match(
			findAddressPathProblem(
				link({ href: "../terms/index.html" }),
				"/terms/index.html",
			),
			/href "\.\.\/terms\/index\.html" is no web address/,
		);
	});
});
