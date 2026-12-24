import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
	listMarkupNodes,
	parseHtml,
} from "../../../../../src/shared/build/html.mjs";
import {
	ADDRESS_PATH_MARK,
	findAddressPathProblem,
} from "../../../../check/texts/resolve-address-path.mjs";

const ADDRESS_PATH_WITHOUT_HREF_PATTERN =
	/carries data-address-path on an element with no href/;

const HREF_TERMS_INDEX_HTML_IS_NO_WEB_ADDRESS_PATTERN =
	/href "\.\.\/terms\/index\.html" is no web address/;

const ADDRESS = "https://docs.aws.amazon.com/efs/latest/ug/features.html";

const PATH = ADDRESS;

const buildLink = (attributes) => ({
	type: "element",
	name: "a",
	attributes,
	children: [],
});

it("uses the original href for a full marked address", () => {
	const node = buildLink({ href: ADDRESS, [ADDRESS_PATH_MARK]: "full" });
	assert.equal(findAddressPathProblem(node, ADDRESS), null);
	assert.equal(
		findAddressPathProblem(node, "docs.aws.amazon.com/…/features.html"),
		'shows "' +
			"docs.aws.amazon.com/…/features.html" +
			'" for the full address of its href, which is "' +
			ADDRESS +
			'"',
	);
});

it("keeps each full marked address, including its query, in a numbered list", () => {
	const tree = parseHtml(
		[
			'<ol><li><a href="https://docs.example.test/area/guide.html?step=1" data-address-path="full">First</a></li>',
			'<li><a href="https://docs.example.test/area/guide.html?step=2" data-address-path="full">Second</a></li></ol>',
		].join(""),
	);
	const [first] = [...listMarkupNodes(tree)].filter(
		(node) => node.name === "a",
	);
	assert.equal(
		findAddressPathProblem(
			first,
			"https://docs.example.test/area/guide.html?step=1",
		),
		null,
	);
	assert.equal(
		findAddressPathProblem(first, "docs.example.test/…/guide.html"),
		'shows "docs.example.test/…/guide.html" for the full address of its href, which is "https://docs.example.test/area/guide.html?step=1"',
	);
});

describe("address path", () => {
	it("is named data-address-path", () => {
		assert.equal(ADDRESS_PATH_MARK, "data-address-path");
	});

	it("accepts the text that equals the path of the link’s own href", () => {
		assert.equal(
			findAddressPathProblem(buildLink({ href: `${ADDRESS}#billing` }), PATH),
			null,
		);
	});

	it("refuses a text that differs from the path, by a letter or by an addition", () => {
		for (const seen of [
			"/efs/latest/ug/feature.html",
			`${PATH} extra`,
			`${PATH} (opens a new tab)`,
			"",
			"AWS page",
		]) {
			assert.equal(
				findAddressPathProblem(buildLink({ href: ADDRESS }), seen),
				`shows "${seen}" for the full address of its href, which is "${PATH}"`,
				seen,
			);
		}
	});

	it("refuses the mark on an element with no href, or an empty one", () => {
		for (const attributes of [{}, { href: "" }]) {
			assert.match(
				findAddressPathProblem(buildLink(attributes), PATH),
				ADDRESS_PATH_WITHOUT_HREF_PATTERN,
			);
		}
	});

	it("refuses an href that is no web address with a path to show", () => {
		assert.match(
			findAddressPathProblem(
				buildLink({ href: "../terms/index.html" }),
				"/terms/index.html",
			),
			HREF_TERMS_INDEX_HTML_IS_NO_WEB_ADDRESS_PATTERN,
		);
	});
});
