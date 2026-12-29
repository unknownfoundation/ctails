import assert from "node:assert/strict";
import { it } from "node:test";
import { renderSourceAddress } from "../../../../../../src/cloudsoup/features/reference/views/render-source-address.mjs";
import {
	formatHtmlText,
	listElements,
	readTextContent,
} from "../../../../../support/shared/read-family-markup.mjs";

const options = {
	address: "https://docs.aws.amazon.com/service/StartHere.html",
	word: () => "(opens a new tab)",
	escape: formatHtmlText,
	hrefRef: "service#source",
};

it("draws the full address with provenance and leaves breaks within the URL", () => {
	const markup = renderSourceAddress(options);
	const [link] = listElements(markup, "a");

	assert.equal(link.attributes["data-address-path"], "full");
	assert.equal(
		link.attributes.href,
		"https://docs.aws.amazon.com/service/StartHere.html",
	);
	assert.equal(link.attributes["data-link-address-field"], "service#source");
	assert.equal(link.attributes.target, "_blank");
	assert.equal(
		link.attributes["aria-label"],
		"https://docs.aws.amazon.com/service/StartHere.html (opens a new tab)",
	);
	assert.equal(
		readTextContent(link),
		"https://docs.aws.amazon.com/service/StartHere.html",
	);
	assert.equal(listElements(markup, "br").length, 0);
	assert.ok(listElements(markup, "wbr").length > 1);
});

it("the full source text offers breaks only at the permitted delimiters", () => {
	const address = "https://example.test/a_b.c?x=y&z=q#tail";
	const markup = renderSourceAddress({ ...options, address });
	const [label] = listElements(markup, "span");
	assert.equal(readTextContent(label), address);
	assert.deepEqual(
		label.children
			.filter((node) => node.type === "text")
			.map((node) => node.text),
		[
			"https:/",
			"/",
			"example.",
			"test/",
			"a_",
			"b.",
			"c?",
			"x=",
			"y&",
			"z=",
			"q#",
			"tail",
		],
	);
	assert.equal(listElements(markup, "wbr").length, 11);
});
