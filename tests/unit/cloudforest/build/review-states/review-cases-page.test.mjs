// The catalogue points reviewers to the same addresses that drive the table fixtures.

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { it } from "node:test";
import { PAGE_ASSETS } from "../../../../../scripts/build/render-pages/settings.mjs";
import { resolveSourceUrl } from "../../../../../scripts/shared/testing/roots.mjs";
import { readPageInputs } from "../../../../../src/cloudforest/build/page-inputs.mjs";
import { buildPages } from "../../../../../src/cloudforest/build/templates/compose-pages.mjs";
import {
	listMarkupNodes,
	parseHtml,
	readTextContent,
} from "../../../../../src/shared/build/html.mjs";
import { readPageRegistry } from "../../../../../src/shared/build/read-page-registry.mjs";
import { readSourceRecord } from "../../../../../src/shared/build/source-record.mjs";
import { formatHtmlText } from "../../../../../src/shared/markup/escape.mjs";
import { calculateTextOrder } from "../../../../../scripts/shared/repository/calculate-text-order.mjs";

const WHITESPACE_PATTERN = /\s+/;

readPageInputs();

it("only the review build lists the visible cases with their words, verdict and registered state", () => {
	const page = buildPages({ pageAssets: PAGE_ASSETS, reviewAddresses: true })[
		"review-cases.html"
	];
	assert.equal(typeof page, "string");
	const app = new URL("../../../../../src/cloudforest/", import.meta.url);
	const read = (file) =>
		readSourceRecord(
			readFileSync(resolveSourceUrl(new URL(file, app)), "utf8"),
		);
	const { cases } = read("config/records/content/review/cases.mjs");
	const states = readPageRegistry(
		resolveSourceUrl(new URL("page-registry.mjs", app)),
	).states;
	const addressOf = (id) =>
		new URLSearchParams(cases.find((row) => row.id === id).state);
	assert.equal(addressOf("S5.07").get("places"), "two-share-first");
	assert.equal(addressOf("S5.06").get("awards"), "given");
	// The five case sheets number their rows consecutively. The package test also reads the sheets themselves.
	const expected = [19, 17, 15, 15, 14].flatMap((last, index) =>
		Array.from(
			{ length: last },
			(_, n) => `S${index + 1}.${String(n + 1).padStart(2, "0")}`,
		),
	);
	const nodes = [...listMarkupNodes(parseHtml(page))];
	const headings = nodes.filter(
		(node) =>
			node.name === "a" &&
			node.parent.name === "h3" &&
			node.parent.parent.name === "article",
	);
	expected.unshift("P24");
	assert.equal(addressOf("P24").get("notice"), "storage-unavailable");
	assert.deepEqual(
		headings
			.map((link) => readTextContent(link).trim().split(WHITESPACE_PATTERN)[0])
			.sort(calculateTextOrder),
		expected,
	);
	const links = nodes
		.filter((node) => node.name === "a")
		.map((node) => node.attributes.href);
	const translatedAtStart = [
		"S1.07",
		"S1.08",
		"S1.09",
		"S1.12",
		"S1.13",
		"S1.14",
	];
	for (const { id, words, source, verdict, state } of cases) {
		assert.ok(
			page.includes(id) && verdict && page.includes(formatHtmlText(verdict)),
			id,
		);
		if (translatedAtStart.includes(id) || words) {
			assert.ok(
				words &&
					page.includes(formatHtmlText(words)) &&
					page.includes(formatHtmlText(source)),
				id,
			);
		}
		if (state.startsWith("?"))
			assert.ok(
				states.some(
					(row) => row.page === "cloudforest/index.html" && row.state === state,
				),
				id,
			);
		const href = (state.startsWith("?") ? "index.html" : "") + state;
		assert.ok(
			links.includes(href) || links.includes(href.replaceAll("&", "&amp;")),
			id,
		);
	}
	assert.equal(
		buildPages({ pageAssets: PAGE_ASSETS, reviewAddresses: false })[
			"review-cases.html"
		],
		undefined,
	);
});

it("links every reachable end of all four games", () => {
	const html = buildPages({ pageAssets: PAGE_ASSETS, reviewAddresses: true })[
		"review-cases.html"
	];
	const table = [...listMarkupNodes(parseHtml(html))].find(
		(node) => node.name === "table",
	);
	assert.ok(table);
	const matrix = [...listMarkupNodes(table)]
		.filter((node) => node.name === "a")
		.map((node) => node.attributes.href.replaceAll("&amp;", "&"));
	assert.equal(new Set(matrix).size, 80);
	for (const [index, outcomes] of [
		["one-player"],
		["one-winner", "all-share-first"],
		["one-winner", "two-share-first", "two-share-second", "all-share-first"],
		[
			"one-winner",
			"two-share-first",
			"three-share-first",
			"two-share-second",
			"all-share-first",
		],
	].entries()) {
		for (const outcome of outcomes)
			assert.ok(
				matrix.includes(
					"index.html?screen=end&game=flash&seats=" +
						(index + 1) +
						"&finish=board-empty&places=" +
						outcome,
				),
			);
	}
	assert.ok(
		matrix.includes(
			"index.html?screen=end&game=collect&seats=4&finish=decks-empty&places=two-share-first",
		),
	);
});

it("the ending matrix has its section title as an accessible label", () => {
	const html = buildPages({ pageAssets: PAGE_ASSETS, reviewAddresses: true })[
		"review-cases.html"
	];
	const nodes = [...listMarkupNodes(parseHtml(html))];
	const table = nodes.find((node) => node.name === "table");
	const heading = nodes.find(
		(node) => node.name === "h2" && node.parent === table.parent,
	);
	assert.ok(heading.attributes.id);
	assert.equal(table.attributes["aria-labelledby"], heading.attributes.id);
});
