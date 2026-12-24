// Semantics of the shipped card, terms and search. Geometry, speech and colours need the browser probes.

import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { resolveSourceUrl } from "../../../scripts/shared/testing/roots.mjs";
import {
	buildSearchPayload as searchIndex,
	readPageInputs,
} from "../../../src/cloudsoup/build/templates/presentation.mjs";
import {
	listMarkupNodes,
	parseHtml,
	readAncestors,
	readTextContent,
} from "../../../src/shared/build/html.mjs";

readPageInputs();

const SCROLL_PADDING_TOP_BLOCK_PATTERN = /scroll-padding-(top|block-start)\s*:/;

const MARKS_UL_DISPLAY_FLEX_PATTERN =
	/\.marks ul\s*\{[^}]*display:\s*flex;[^}]*flex-wrap:\s*wrap/;

const ROLE_STATUS_PATTERN = /role="status"/;

const TEXT_PATTERN = /^h\d$/;

const MIN_HEIGHT_BLOCK_SIZE_PATTERN =
	/min-(?:height|block-size):\s*var\(--target\)/;

const TRIM_PATTERN = /,\s*/;

const read = (path) =>
	readFileSync(resolveSourceUrl(`src/cloudsoup/${path}`), "utf8");

const nodes = (path) => [
	...listMarkupNodes(parseHtml(read(`../../dist/cloudsoup/${path}index.html`))),
];

const card = nodes("storage/amazon-efs/");

const hasClass = (node, cls) =>
	(node.attributes?.class ?? "").split(" ").includes(cls);

const inside = (node, name) =>
	[...readAncestors(node.parent)].some((n) => n.name === name);

const readStyleToken = read("../../dist/cloudsoup/cloudsoup.css");

describe("Soup accessibility review", () => {
	it("reserves scroll padding and lets the kind tabs wrap at their content widths", () => {
		assert.ok(SCROLL_PADDING_TOP_BLOCK_PATTERN.test(readStyleToken));
		assert.ok(MARKS_UL_DISPLAY_FLEX_PATTERN.test(readStyleToken));
	});
	it("names the heading once, preserving its animated letters", () => {
		const h1 = card.find((n) => n.name === "h1");
		const whole = [...listMarkupNodes(h1)].filter((n) =>
			hasClass(n, "visually-hidden"),
		);
		assert.deepEqual(whole.map(readTextContent), [
			"Amazon Elastic File System",
		]);
		for (const letter of [...listMarkupNodes(h1)].filter((n) =>
			hasClass(n, "display-word"),
		)) {
			assert.ok(
				[...readAncestors(letter)].some(
					(n) => n.attributes?.["aria-hidden"] === "true",
				),
			);
		}
	});
	it("keeps search announcements mounted outside the hidden results and avoids nested statuses", () => {
		const region = card.find(
			(n) => n.attributes?.role === "status" && hasClass(n, "visually-hidden"),
		);
		assert.ok(
			region &&
				![...readAncestors(region)].some((n) => n.attributes?.id === "drop"),
		);
		for (const row of searchIndex().uncovered)
			assert.doesNotMatch(row.html, ROLE_STATUS_PATTERN);
	});
	it("defines forced-colour names, current states and control edges", () => {
		const rules = [
			...readStyleToken.matchAll(
				/@media\s*\(forced-colors:\s*active\)\s*\{((?:[^{}]|\{[^{}]*\})*)\}/g,
			),
		]
			.map((m) => m[1])
			.join(" ");
		for (const selector of [
			".fam-name",
			".fam-item",
			".go",
			".marks",
			".icon-button",
		])
			assert.ok(rules.includes(selector), selector);
	});
	it("gives every panel a second-level heading and each nested section a third-level heading", () => {
		const groups = card.filter(
			(n) => hasClass(n, "kind-head") || hasClass(n, "section-head"),
		);
		assert.ok(groups.length > 0);
		for (const group of groups) {
			const heading = group.children.find((n) => TEXT_PATTERN.test(n.name));
			assert.ok(heading, group.attributes.class);
			if (
				hasClass(group, "kind-head") ||
				hasClass(group.parent, "use-section") ||
				hasClass(group.parent, "source-list")
			)
				assert.equal(heading.name, "h2");
			else assert.ok(["h3", "h5"].includes(heading.name), heading.name);
		}
	});
	it("keeps a full target on the footer maker link", () => {
		for (const s of [".foot-maker", ".foot-link"]) {
			assert.ok(
				readStyleToken.split("}").some(
					(rule) =>
						MIN_HEIGHT_BLOCK_SIZE_PATTERN.test(
							rule.slice(rule.lastIndexOf("{") + 1),
						) &&
						rule
							.slice(0, rule.lastIndexOf("{"))
							.trim()
							.split(TRIM_PATTERN)
							.some((sel) => sel.endsWith(s)),
				),
				s,
			);
		}
	});
	it("names tables by their headings and ships their frames without a keyboard stop", () => {
		const tables = card.filter((n) => n.name === "table");
		assert.ok(tables.length);
		for (const table of tables) {
			assert.equal(
				table.attributes["aria-labelledby"],
				table.parent.attributes["aria-labelledby"],
			);
			assert.equal(table.parent.attributes.tabindex, undefined);
		}
	});
	it("keeps both page-ending landmarks after main", () => {
		for (const n of card.filter(
			(observedN) =>
				observedN.name === "footer" || observedN.attributes?.id === "bar",
		))
			assert.ok(!inside(n, "main"));
	});
	it("initially hides the script-only About button", () => {
		assert.ok(
			Object.hasOwn(
				card.find((n) => hasClass(n, "foot-about")).attributes,
				"hidden",
			),
		);
	});
});
