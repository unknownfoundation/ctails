// The catalogue points reviewers to the same addresses that drive the table fixtures.
import { initializePageInputs } from "../../../src/cloudforest/pages/page-inputs.mjs";
import { resolveSourceUrl } from "../../lib/roots.mjs";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { it } from "node:test";
import { escapeHtml } from "../../../src/shared/lib/escape.mjs";
import { parse, textOf, walk } from "../../../scripts/check/html.mjs";
import { pages } from "../../../src/cloudforest/pages/pages.mjs";

initializePageInputs();

it("S1.19 only the review build lists the visible cases with their words, verdict and registered state", () => {
	const page = pages({ reviewAddresses: true })["review-cases.html"];
	assert.equal(typeof page, "string");
	const app = new URL("../../../src/cloudforest/", import.meta.url);
	const read = (file) =>
		JSON.parse(readFileSync(resolveSourceUrl(new URL(file, app)), "utf8"));
	const { cases } = read("../../data/cloudforest/content/review/cases.json");
	const states = read("pages.json").states;
	const addressOf = (id) =>
		new URLSearchParams(cases.find((row) => row.id === id).state);
	assert.equal(addressOf("S5.07").get("outcome"), "shared-first-2");
	assert.equal(addressOf("S5.06").get("ceremony"), "1");
	// The five case sheets number their rows consecutively. The package test also reads the sheets themselves.
	const expected = [19, 17, 15, 15, 14].flatMap((last, index) =>
		Array.from(
			{ length: last },
			(_, n) => "S" + (index + 1) + "." + String(n + 1).padStart(2, "0"),
		),
	);
	const nodes = [...walk(parse(page))];
	const headings = nodes.filter(
		(node) =>
			node.name === "a" &&
			node.parent.name === "h3" &&
			node.parent.parent.name === "article",
	);
	expected.unshift("P24");
	assert.equal(addressOf("P24").get("notice"), "unavailable");
	assert.deepEqual(
		headings.map((link) => textOf(link).trim().split(/\s+/)[0]).sort(),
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
			page.includes(id) && verdict && page.includes(escapeHtml(verdict)),
			id,
		);
		if (translatedAtStart.includes(id) || words) {
			assert.ok(
				words &&
					page.includes(escapeHtml(words)) &&
					page.includes(escapeHtml(source)),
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
		pages({ reviewAddresses: false })["review-cases.html"],
		undefined,
	);
});

it("links every reachable end of all four games", () => {
	const html = pages({ reviewAddresses: true })["review-cases.html"];
	const table = [...walk(parse(html))].find((node) => node.name === "table");
	assert.ok(table);
	const matrix = [...walk(table)]
		.filter((node) => node.name === "a")
		.map((node) => node.attributes.href.replaceAll("&amp;", "&"));
	assert.equal(new Set(matrix).size, 80);
	for (const [index, outcomes] of [
		["one-seat"],
		["one", "all-tied"],
		["one", "shared-first-2", "shared-second", "all-tied"],
		["one", "shared-first-2", "shared-first-3", "shared-second", "all-tied"],
	].entries()) {
		for (const outcome of outcomes)
			assert.ok(
				matrix.includes(
					"index.html?screen=end&game=flash&seats=" +
						(index + 1) +
						"&end=board-empty&outcome=" +
						outcome,
				),
			);
	}
	assert.ok(
		matrix.includes(
			"index.html?screen=end&game=collect&seats=4&end=decks&outcome=shared-first-2",
		),
	);
});
