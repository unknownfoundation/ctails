import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { buildSourceAddressLabel as sourceAddressLabel } from "../../../../src/shared/sources/build-source-address-label.mjs";

const ADDRESS = "https://docs.aws.amazon.com/efs/latest/ug/features.html";
const PATH = "docs.aws.amazon.com/…/features.html";

describe("address path", () => {
	it("is the address without its scheme, its query and its fragment, shortened between the host and the tail", () => {
		assert.equal(sourceAddressLabel(ADDRESS), PATH);
		assert.equal(sourceAddressLabel(`${ADDRESS}?view=full#billing`), PATH);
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
});

it("adds the shortest distinguishing prefix or suffix for peers with the same filename", () => {
	const base = "https://docs.example/";
	const prefix = `${base}alpha/stable/index/Start.html`;
	const suffix = `${base}common/deep/alpha/Start.html`;

	assert.equal(
		sourceAddressLabel(prefix, [`${base}beta/stable/index/Start.html`]),
		"docs.example/alpha/…/Start.html",
	);
	assert.equal(
		sourceAddressLabel(suffix, [`${base}common/deep/beta/Start.html`]),
		"docs.example/…/alpha/Start.html",
	);
	assert.equal(
		sourceAddressLabel(prefix, [
			prefix,
			"../relative",
			"https://other.example/beta/stable/index/Start.html",
		]),
		"docs.example/…/Start.html",
	);
});

it("keeps the full path when abbreviating any segment would hide the difference", () => {
	assert.equal(
		sourceAddressLabel("https://docs.example/x/y/z/S.html", [
			"https://docs.example/x/y/y/z/S.html",
		]),
		"docs.example/x/y/z/S.html",
	);
});

it("keeps the first two path segments when only the second distinguishes the pages", () => {
	assert.equal(
		sourceAddressLabel("https://docs.example/a/b/long/S.html", [
			"https://docs.example/a/c/long/S.html",
		]),
		"docs.example/a/b/…/S.html",
	);
});

it("keeps the query when it distinguishes two otherwise identical paths", () => {
	const address = "https://docs.example/common/path/Start.html";

	assert.equal(
		sourceAddressLabel(`${address}?mode=one`, [`${address}?mode=two`]),
		"docs.example/…/Start.html?mode=one",
	);
});
