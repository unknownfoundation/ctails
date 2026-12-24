// The family bar keeps navigation within the project in the same tab.

import assert from "node:assert/strict";
import fs from "node:fs";
import { syncBuiltinESMExports } from "node:module";
import { after, before, describe, it, mock } from "node:test";
import { PAGE_ASSETS } from "../../../../scripts/build/render-pages/settings.mjs";
import { readCheckoutAsSourceValues } from "../../../../scripts/shared/testing/fixtures/checkout-source-values.mjs";
import {
	listMarkupNodes,
	parseHtml,
} from "../../../../src/shared/build/html.mjs";
import { readBuildProblemCount } from "../../../../src/shared/build/problems.mjs";
import {
	readBarMarkup,
	renderBar as renderPreparedBar,
} from "../../../../src/shared/build/render-bar.mjs";
import {
	listElements,
	readTextContent,
} from "../../../support/shared/read-family-markup.mjs";

const renderBar = (page, { templatePath, ...options }) =>
	renderPreparedBar(readBarMarkup(page, templatePath), {
		...options,
		recordWord: options.used
			? (key) => {
					options.used.add(key);
				}
			: null,
	});

const HREF_INDEX_PATTERN = /href="index\.html"/;

const SRC_SHARED_LOGOS_CLOUD_PATTERN =
	/src="\.\.\/\.\.\/\.\.\/shared\/logos\/cloud-soup\.svg"/;

const CLOUD_PATTERN = /^Cloud [^"]+$/;

const HREF_CLOUDSOUP_INDEX_PATTERN = /href="\.\.\/cloudsoup\/index\.html"/;

const HREF_INDEX_EXPRESSION = /href="\.\.\/\.\.\/index\.html"/;

let restoreInputPresence;

before(() => {
	restoreInputPresence = readCheckoutAsSourceValues({ mock });
});

it("renders the split maker name and marks the displayed words for locale checks", () => {
	const used = new Set();
	const html = renderBar("cloudsoup", {
		used,
		templatePath: PAGE_ASSETS.bar,
	});
	const [header] = listElements(html, "header");
	const maker = listElements(html, "a").find((link) =>
		link.attributes.class.includes("fam-maker"),
	);
	const names = maker.children
		.filter((node) => node.name === "span")
		.map((node) => [
			node.attributes["data-label"] ?? null,
			readTextContent(node).trim(),
		]);

	assert.equal(
		header.children.find((node) => node.name === "nav").attributes.class,
		"fam",
	);
	assert.deepEqual(names, [
		["common.maker", "Unknown Foundation"],
		[null, "Unknown Foundation (opens a new tab)"],
	]);
	assert.ok(used.has("common.maker"));
	assert.ok(used.has("common.newTab"));
	assert.ok(used.has("bar.sound"));
	assert.ok(used.has("bar.products.cloudsoup"));
	assert.ok(
		listElements(html, "span").some(
			(node) =>
				node.attributes["data-label"] === "bar.sound" &&
				readTextContent(node) === "Sound",
		),
	);
});

after(() => restoreInputPresence?.());

it("the four products share the current tab while the maker uses a new one", () => {
	for (const product of [
		"cloudsoup",
		"cloudballoon",
		"cloudforest",
		"cloudsunset",
	]) {
		const links = [
			...listMarkupNodes(
				parseHtml(renderBar(product, { templatePath: PAGE_ASSETS.bar })),
			),
		].filter((node) => node.name === "a");
		const sites = links.filter((link) =>
			link.attributes.class.split(" ").includes("fam-item"),
		);
		assert.deepEqual(
			sites.map((link) => link.attributes.target),
			Array(4).fill(undefined),
		);
		assert.deepEqual(
			sites.map((link) => readTextContent(link).trim()),
			["Cloud Soup", "Cloud Balloon", "Cloud Forest", "Cloud Sunset"],
		);
		const bar = listElements(
			renderBar(product, { templatePath: PAGE_ASSETS.bar }),
			"li",
		);
		assert.equal(readTextContent(bar[0]).trim(), "CTales");
		assert.ok(
			[...listMarkupNodes(bar.at(-1))].some(
				(node) =>
					node.name === "button" && node.attributes.class.includes("fam-sound"),
			),
		);
		for (const link of sites)
			if (!link.attributes["aria-current"])
				assert.match(link.attributes["aria-label"], CLOUD_PATTERN);
		const maker = links.find((link) =>
			link.attributes.class.includes("fam-maker"),
		);
		assert.equal(maker.attributes.target, "_blank");
		assert.equal(maker.attributes.rel, "noopener noreferrer");
	}
});

const renderFixtureBar = (test, markup, used) => {
	const readFile = fs.readFileSync;
	const replacement = test.mock.method(fs, "readFileSync", (file, ...args) =>
		String(file).endsWith("/src/shared/navigation/site-bar.html")
			? markup
			: readFile(file, ...args),
	);
	test.after(() => {
		replacement.mock.restore();
		syncBuiltinESMExports();
	});
	syncBuiltinESMExports();

	return renderBar("cloudsoup", { templatePath: PAGE_ASSETS.bar, used });
};

const CURRENT_PAGE_LINK = '<a href="../cloudsoup/index.html">Home</a>';

it("records a locale key used only in the first part of a split word", (test) => {
	const used = new Set();
	const html = renderFixtureBar(
		test,
		CURRENT_PAGE_LINK +
			'<span><span data-word="common.maker:first"></span></span>',
		used,
	);

	assert.deepEqual(used, new Set(["common.maker"]));
	assert.equal(readTextContent(listElements(html, "span")[0]), "Unknown");
});

it("relativizes image sources without marking them as page links", (test) => {
	const html = renderFixtureBar(
		test,
		`${CURRENT_PAGE_LINK}<img src="../cloudsunset/index.html">`,
	);
	const [page] = listElements(html, "a");
	const [image] = listElements(html, "img");

	assert.equal(page.attributes["aria-current"], "page");
	assert.equal(image.attributes.src, "../cloudsunset/index.html");
	assert.equal(image.attributes["aria-current"], undefined);
	assert.equal(image.attributes["aria-label"], undefined);
});

const findBarLink = (html, product) =>
	html.match(new RegExp(`<a class="fam-item fam-${product}"[^>]*>`))[0];

const CURRENT = 'aria-current="page"';

describe("bar", () => {
	it("leads Cloud Soup's item to the site's address, written from the page's folder", () => {
		assert.match(
			findBarLink(
				renderBar("cloudballoon", { templatePath: PAGE_ASSETS.bar }),
				"soup",
			),
			HREF_CLOUDSOUP_INDEX_PATTERN,
		);
		assert.match(
			findBarLink(
				renderBar("cloudsoup/storage/amazon-s3", {
					templatePath: PAGE_ASSETS.bar,
				}),
				"soup",
			),
			HREF_INDEX_EXPRESSION,
		);
		assert.match(
			findBarLink(
				renderBar("cloudsoup", { templatePath: PAGE_ASSETS.bar }),
				"soup",
			),
			HREF_INDEX_PATTERN,
		);
	});

	it("marks the page's own product current on any page under its folder, and no other, with no problem", () => {
		const beforeCount = readBuildProblemCount();

		for (const [page, own] of [
			["cloudsoup", "soup"],
			["cloudsoup/storage", "soup"],
			["cloudsoup/storage/amazon-s3", "soup"],
			["cloudballoon", "balloon"],
			["cloudsunset", "sunset"],
		]) {
			const html = renderBar(page, { templatePath: PAGE_ASSETS.bar });
			for (const product of ["soup", "balloon", "forest", "sunset"])
				assert.equal(
					findBarLink(html, product).includes(CURRENT),
					product === own,
					`${page}: ${product}`,
				);
		}
		assert.equal(readBuildProblemCount(), beforeCount);
	});

	it("writes a logo's address from the page's folder", () => {
		assert.match(
			renderBar("cloudsoup/storage/amazon-s3", {
				templatePath: PAGE_ASSETS.bar,
			}),
			SRC_SHARED_LOGOS_CLOUD_PATTERN,
		);
	});
});
