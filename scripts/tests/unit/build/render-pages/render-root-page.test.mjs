import assert from "node:assert/strict";
import { it } from "node:test";
import { ROOT } from "../../../../../src/shared/build/source-files.mjs";
import {
	listMarkupNodes,
	parseHtml,
	readTextContent,
} from "../../../../../src/shared/build/html.mjs";
import { renderRootPage } from "../../../../build/render-pages/render-root-page.mjs";
import { DELIVERY } from "../../../../build/site/settings.mjs";

const HREF_CLOUD_SOUP_PATTERN = /<a href="([^"]+)">Cloud Soup<\/a>/;

const SOUP_ROOT_REDIRECT_PATTERN =
	/<meta http-equiv="refresh" content="0;\s*url=cloudsoup\/index\.html">/i;

const readWords = (key) => (key === "masthead.cloud" ? "Cloud" : "Soup");

it("escapes landing page addresses, displayed words and generator metadata", () => {
	const settings = {
		home: 'landing.html?group=one&title="Two"',
		generator: 'sample"><extra>',
		product: 'example"',
		words: ["first", "second"],
		styles: ['one.css?name="A&B"', "two.css"],
	};
	const words = { first: "A & B", second: "<Card>" };
	const html = renderRootPage("/landing", settings, (key) => words[key]);
	const nodes = [...listMarkupNodes(parseHtml(html))];
	const byName = (name) => nodes.filter((node) => node.name === name);
	assert.deepEqual(byName("extra"), []);
	assert.equal(byName("html")[0].attributes["data-product"], settings.product);
	assert.equal(
		byName("meta").find(({ attributes }) => attributes.name === "generator")
			.attributes.content,
		settings.generator,
	);
	assert.equal(
		byName("meta").find(
			({ attributes }) => attributes["http-equiv"] === "refresh",
		).attributes.content,
		`0; url=${settings.home}`,
	);
	assert.equal(byName("a")[0].attributes.href, settings.home);
	assert.equal(readTextContent(byName("title")[0]), "A & B <Card>");
	assert.equal(readTextContent(byName("a")[0]), "A & B <Card>");
	assert.deepEqual(
		byName("link").map(({ attributes }) => attributes.href),
		settings.styles,
	);
	assert.throws(
		() =>
			renderRootPage("/landing", settings, (key) =>
				key === "first" ? "A & B" : undefined,
			),
		{ message: "missing family word: second" },
	);
});

it("the root landing page uses the selected root’s current words", () => {
	const root = "/selected-landing";
	const readPaths = [];
	for (const name of ["Broth", "Stew"]) {
		const html = renderRootPage(root, DELIVERY.landing, (key, selectedRoot) => {
			readPaths.push(selectedRoot);
			return key === "masthead.cloud" ? "Cloud" : name;
		});
		assert.equal(typeof html, "string");
		assert.ok(html.includes(`<title>Cloud ${name}</title>`));
		assert.ok(html.includes(`>Cloud ${name}</a>`));
	}
	assert.deepEqual(new Set(readPaths), new Set([root]));
});

it("refreshes immediately and links by the same file-relative address with the product name", () => {
	const html = renderRootPage(ROOT, DELIVERY.landing, readWords);
	assert.equal(typeof html, "string");
	const href = html.match(HREF_CLOUD_SOUP_PATTERN)?.[1];
	assert.equal(href, "cloudsoup/index.html");
	assert.match(html, SOUP_ROOT_REDIRECT_PATTERN);
	const destination = new URL(href, "file:///site/index.html");
	assert.equal(destination.pathname, "/site/cloudsoup/index.html");
});
