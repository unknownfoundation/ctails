import assert from "node:assert/strict";
import { it } from "node:test";
import { buildSearchMarkup } from "../../../../../../src/cloudsoup/features/search/views/search-markup.mjs";
import { buildUncoveredService } from "../../../../../../src/cloudsoup/features/search/engine/uncovered-service.mjs";
import {
	homePage,
	sunsetPage,
} from "../../../../../../src/cloudsoup/build/paths.mjs";
import { renderNamedSource } from "../../../../../../src/cloudsoup/build/content/sources.mjs";
import {
	listMarkupNodes,
	parseHtml,
	readTextContent,
} from "../../../../../../src/shared/build/html.mjs";
import {
	markupInputs,
	signs,
} from "../../../../../fixtures/cloudsoup/reference-presentation.mjs";

const MOVE_MADE_SUCCESSOR_PATTERN = /Move to Made successor/;

const MOVE_PATTERN = /Move to/;

const MOVE_REPLACEMENT_PATTERN = /Move to|replacement/;

const EXAMPLE_SERVICE_PATTERN = /Example service/;

const { renderUncoveredService } = buildSearchMarkup({
	loaderPath: "shared/features/loader.js",
	searchPartName: "search-index",
	...markupInputs,
	...signs,
	renderNamedSource,
	homePage,
	sunsetPage,
});

const record = {
	id: "example",
	name: "Example service",
	summary: "Example service ended.",
	replacement: null,
	replacement_status: "not-recorded",
	status: "ended",
	refs: {
		name: "example.name",
		summary: "example.summary",
		replacement: "example.replacement",
	},
};

const draw = (fields) =>
	parseHtml(
		renderUncoveredService(buildUncoveredService({ ...record, ...fields })),
	);

const links = (fragment) =>
	[...listMarkupNodes(fragment)].filter((node) => node.name === "a");

for (const [title, fields, expected] of [
	[
		"documentation",
		{ page: "https://example.test/page", page_role: "documentation" },
		"AWS page",
	],
	[
		"lifecycle coverage",
		{ page: "https://example.test/page", page_role: "lifecycle-list" },
		"AWS lifecycle list",
	],
	[
		"lifecycle listing",
		{ listed_on: "https://example.test/page" },
		"AWS lifecycle list",
	],
	[
		"announcement",
		{ announcement: "https://example.test/page" },
		"AWS announcement",
	],
]) {
	it(`labels a retirement's ${title} by its recorded evidence role`, () => {
		const [source] = links(draw(fields));
		assert.equal(readTextContent(source), expected);
		assert.equal(source.attributes.href, "https://example.test/page");
	});
}

it("lists only the Cloud Sunset entry when no AWS evidence address is supplied", () => {
	assert.deepEqual(links(draw()).map(readTextContent), ["Cloud Sunset"]);
});

it("shows the named replacement from its supplied field", () => {
	assert.match(
		readTextContent(
			draw({
				replacement_status: "named",
				replacement: "Made successor",
			}),
		),
		MOVE_MADE_SUCCESSOR_PATTERN,
	);
});

it("shows the family word when AWS names no replacement", () => {
	const fragment = draw({ replacement_status: "none-named" });
	const labelled = [...listMarkupNodes(fragment)].find(
		(node) => node.attributes?.["data-label"] === "row.noReplacement",
	);
	assert.equal(readTextContent(labelled), "AWS names no replacement");
	assert.doesNotMatch(readTextContent(fragment), MOVE_PATTERN);
});

it("omits a replacement message when the record gives no replacement status", () => {
	assert.doesNotMatch(readTextContent(draw()), MOVE_REPLACEMENT_PATTERN);
});

it("links a retirement result directly to its Cloud Sunset entry in a new tab", () => {
	const [link] = links(draw());
	assert.equal(link.attributes.href, "../cloudsunset/index.html#example");
	assert.equal(link.attributes.target, "_blank");
});

it("uses the retirement markup and supplied status for a service without a card", () => {
	const fragment = draw();
	assert.match(readTextContent(fragment), EXAMPLE_SERVICE_PATTERN);
	const elements = [...listMarkupNodes(fragment)];
	assert.ok(
		elements.some((node) => node.attributes?.["data-closed-value"] === "ended"),
	);
	assert.ok(
		!elements.some((node) =>
			node.attributes?.class?.split(" ").includes("overview-service-link"),
		),
	);
});
