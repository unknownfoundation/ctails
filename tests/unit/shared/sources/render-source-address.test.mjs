import assert from "node:assert/strict";
import { it } from "node:test";
import { renderSourceAddress } from "../../../../src/shared/sources/render-source-address.mjs";
import {
	formatHtmlText,
	listElements,
	readTextContent,
} from "../../../support/shared/read-family-markup.mjs";

const options = {
	address: "https://docs.aws.amazon.com/service/StartHere.html#explanation",
	word: () => "(opens a new tab)",
	escape: formatHtmlText,
	hrefRef: "service#source",
};

it("draws a shortened AWS address with a readable break and a fragment-free destination", () => {
	const markup = renderSourceAddress(options);
	const [link] = listElements(markup, "a");

	assert.equal(
		link.attributes.href,
		"https://docs.aws.amazon.com/service/StartHere.html",
	);
	assert.equal(link.attributes["data-link-address-field"], "service#source");
	assert.equal(link.attributes.target, "_blank");
	assert.equal(
		link.attributes["aria-label"],
		"docs.aws.amazon.com/…/StartHere.html (opens a new tab)",
	);
	assert.equal(listElements(markup, "br").length, 1);
	assert.equal(readTextContent(link), "docs.aws.amazon.com/…/StartHere.html");
});

it("draws the full address when requested and leaves breaks within the URL", () => {
	const markup = renderSourceAddress({ ...options, isFullAddress: true });
	const [link] = listElements(markup, "a");

	assert.equal(link.attributes["data-address-path"], "full");
	assert.equal(
		readTextContent(link),
		"https://docs.aws.amazon.com/service/StartHere.html",
	);
	assert.equal(listElements(markup, "br").length, 0);
	assert.ok(listElements(markup, "wbr").length > 1);
});

it("keeps the host separator before the filename for a shallow address", () => {
	const markup = renderSourceAddress({
		...options,
		address: "https://docs.aws.amazon.com/StartHere.html",
	});

	assert.deepEqual(
		listElements(markup, "span").map((node) => [
			node.attributes.class,
			readTextContent(node),
		]),
		[
			["source-address", "docs.aws.amazon.com/StartHere.html"],
			["source-address-prefix", "docs.aws.amazon.com/"],
			["source-address-tail", "StartHere.html"],
		],
	);
});
