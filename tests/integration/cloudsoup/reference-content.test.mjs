// The content tests compare the shipped reference pages with their records.
import { readPageRegistry } from "../../../src/shared/build/read-page-registry.mjs";
import { resolveSourceUrl } from "../../../scripts/shared/testing/roots.mjs";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { it } from "node:test";
import { areas as AREAS } from "../../../src/cloudsoup/build/content/read-reference.mjs";
import {
	buildAreaPagePath as areaPage,
	buildCardPagePath as cardPage,
} from "../../../src/cloudsoup/build/paths.mjs";
import {
	parseHtml,
	readTextContent,
	listMarkupNodes,
} from "../../../src/shared/build/html.mjs";
import {
	built,
	cardArticle,
	DIST,
} from "../../support/cloudsoup/page-records.mjs";
import { readPageInputs } from "../../../src/cloudsoup/build/templates/presentation.mjs";

readPageInputs();

const DEFAULT_PATTERN = /^Default$/;

const QUOTES_PATTERN = /\.quotes?\[/;

const COMPARISON_COLOR_VAR_INK_PATTERN =
	/\.comparison\s*\{[^}]*color:\s*var\(--ink\)/;

const COMPARISON_THEAD_TH_FONT_PATTERN =
	/\.comparison thead th\s*\{[^}]*font-weight:\s*var\(--weight-strong\)/;

const COMPARISON_RETIRE_DATES_COLOR_PATTERN =
	/(?:\.comparison[^{}]*|\.retire-dates)\s*\{[^}]*color:\s*var\(--ink-soft\)/;

const CHECKED_COLOR_VAR_INK_PATTERN =
	/\.checked-on\s*\{[^}]*color:\s*var\(--ink-soft\)/;

const QUOTATIONS_AWS_TEXT_QUOTED_PATTERN =
	/quotations?|AWS’s text|Quoted from AWS|plus opens/i;

const QUOTES_EXPRESSION = /quotes/i;

const BASED_AWS_DOCUMENTATION_PATTERN = /^Based on AWS documentation of /;

const registry = readPageRegistry(
	resolveSourceUrl("src/cloudsoup/page-registry.mjs"),
);

const sample = JSON.parse(
	readFileSync(
		new URL("../../browser/cloudsoup/pages/key-states.json", import.meta.url),
	),
);

const storage = AREAS.find((area) => area.id === "storage");

const efs = storage.services.find((card) => card.id === "amazon-efs");

const efsPage = cardPage(storage.id, efs.id);

const hasClass = (node, token) =>
	node.attributes?.class?.split(" ").includes(token);

const groupsOn = (nodes, area, path) => {
	const main = nodes.find((node) => node.name === "main");
	assert.ok(main, path);
	const groups = [...listMarkupNodes(main)].filter((node) =>
		hasClass(node, "overview-group"),
	);
	assert.deepEqual(
		groups.map((group) => group.attributes["data-group"]),
		area.groups.map((group) => group.id),
		path,
	);
	for (const [i, group] of groups.entries()) {
		const shortNames = area.groups[i].services.map(
			(card) => card.shortName.text,
		);
		assert.deepEqual(
			[...listMarkupNodes(group)]
				.filter((node) => hasClass(node, "overview-service-name"))
				.map(readTextContent),
			shortNames,
			path,
		);
	}
	return main;
};

const elements = (path) => [...listMarkupNodes(parseHtml(built(path)))];

const article = (area, card) => [
	...listMarkupNodes(cardArticle(built(cardPage(area.id, card.id)), card)),
];

it("keeps documentation links and claims across the reference while removing quotation controls and passages", () => {
	assert.ok(
		article(storage, efs).some(
			(node) => readTextContent(node) === efs.definitions[0].claim.text,
		),
	);
	assert.ok(
		article(storage, efs).some(
			(node) => node.name === "a" && hasClass(node, "source-list-link"),
		),
	);
	for (const path of Object.keys(registry.pages)) {
		const nodes = elements(path);
		const home =
			path === "cloudsoup/index.html"
				? storage
				: AREAS.find((area) => areaPage(area.id) === path);
		if (home) groupsOn(nodes, home, path);
		for (const node of nodes) {
			assert.ok(
				!QUOTES_PATTERN.test(node.attributes?.["data-field"] ?? ""),
				path,
			);
			assert.ok(
				node.name !== "q" &&
					!["quote-chip", "aws", "awsd", "deep", "cell-source"].some((token) =>
						hasClass(node, token),
					),
				path,
			);
			assert.ok(!hasClass(node, "counts"), path);
		}
	}
});

it("keeps a setting’s default value without the Default plaque", () => {
	const values = efs.panels.parts
		.flatMap((section) => section.items)
		.map((item) => item.default)
		.filter(Boolean);
	assert.ok(values.length);
	const nodes = article(storage, efs);
	for (const value of values)
		assert.ok(
			nodes.some(
				(node) =>
					node.attributes?.["data-field"] === value.ref &&
					readTextContent(node) === value.text,
			),
		);
	const defaults = nodes.filter(
		(node) => node.attributes?.["data-label"] === "panel.default",
	);
	assert.ok(defaults.length > 0);
	assert.ok(
		defaults.every(
			(node) => hasClass(node, "label") && hasClass(node.parent, "default"),
		),
	);
	assert.ok(
		nodes
			.filter(
				(node) =>
					node.type === "element" &&
					DEFAULT_PATTERN.test(readTextContent(node)),
			)
			.every((node) => hasClass(node, "label")),
	);
});

it("shows the masthead group as a plain subheading and keeps the foot free of the group card", () => {
	const nodes = article(storage, efs);
	assert.ok(
		nodes.some(
			(node) =>
				hasClass(node, "soup-tabs") &&
				node.name === "h2" &&
				!node.attributes.tabindex,
		),
	);
	assert.ok(!nodes.some((node) => hasClass(node, "kin-plate")));
});

it("heads the figures and flags Facts", () => {
	const s3 = storage.services.find((card) => card.id === "amazon-s3");
	const nodes = article(storage, s3);
	assert.ok(
		nodes.some(
			(node) => node.attributes?.["data-field"] === s3.numbers[0].value.ref,
		),
	);
	assert.ok(
		nodes.some(
			(node) => node.name === "h3" && readTextContent(node) === "Facts",
		),
	);
});

it("shows the AWS documentation check date under the mascot", () => {
	const dated = storage.services.find((card) => card.checkedOn);
	const nodes = article(storage, dated);
	const date = nodes.find(
		(node) =>
			node.name === "time" && node.attributes?.datetime === dated.checkedOn.day,
	);
	assert.ok(date);
	const dateLine = date.parent;
	assert.match(readTextContent(dateLine), BASED_AWS_DOCUMENTATION_PATTERN);
	assert.ok(hasClass(dateLine.parent, "card-mascot"));
	assert.equal(
		dateLine.parent.children.filter((node) => node.name).at(-1),
		dateLine,
	);
});

it("puts each whole group table in Which to pick on its member pages and marks only the current row", () => {
	let comparisons = 0;
	for (const area of AREAS) {
		const path = areaPage(area.id);
		const main = groupsOn(elements(path), area, path);
		assert.ok(
			![...listMarkupNodes(main)].some((node) => node.name === "table"),
			area.id,
		);
		for (const group of area.groups.filter(
			(matchedGroup) => matchedGroup.table,
		)) {
			for (const row of group.table.rows) {
				const card = area.services.find(
					(targetCard) => targetCard.id === row.type,
				);
				assert.ok(card, row.type);
				const nodes = article(area, card);
				const comparison = nodes.find(
					(node) =>
						node.name === "table" &&
						[...listMarkupNodes(node)].some(
							(child) =>
								child.attributes?.["data-field"] ===
								group.table.columns[0].heading.ref,
						),
				);
				assert.ok(comparison, card.id);
				for (let parent = comparison.parent; parent; parent = parent.parent) {
					if (
						parent.name === "section" &&
						[...listMarkupNodes(parent)].some(
							(node) =>
								node.name === "h2" && readTextContent(node) === "Choosing",
						)
					)
						break;
					assert.ok(parent.name !== "article", card.id);
				}
				const rows = [...listMarkupNodes(comparison)].filter(
					(node) => node.name === "tr" && node.parent.name === "tbody",
				);
				assert.deepEqual(
					rows.map((node) =>
						[...listMarkupNodes(node)]
							.find((child) => child.name === "th")
							.children.map(readTextContent)
							.join(""),
					),
					group.table.rows.map((targetRow) => targetRow.name.text),
				);
				assert.deepEqual(
					rows
						.filter((node) =>
							[...listMarkupNodes(node)].some(
								(child) => child.attributes?.["aria-current"] === "page",
							),
						)
						.map((node) =>
							readTextContent(
								node.children.find((child) => child.name === "th"),
							),
						),
					[row.name.text],
				);
				comparisons++;
			}
		}
	}
	assert.ok(comparisons > 0);
});

it("lists the open area’s services directly, with the current service marked", () => {
	const nodes = elements(efsPage);
	const currentArea = nodes.find(
		(node) => hasClass(node, "side-area") && hasClass(node, "is-current"),
	);
	const list = currentArea.children.find((node) => hasClass(node, "side-rows"));
	assert.ok(list);
	const rows = list.children.filter((node) => node.name === "li");
	assert.deepEqual(
		rows.map((row) => readTextContent(row).trim()),
		storage.groups.flatMap((group) =>
			group.services.map((card) => card.shortName.text),
		),
	);
	assert.ok(
		rows.every((row) =>
			row.children.some(
				(link) =>
					link.name === "a" &&
					[...listMarkupNodes(link)].some((node) => hasClass(node, "well")),
			),
		),
	);
	assert.deepEqual(
		rows.flatMap((row) =>
			row.children
				.filter((link) => link.attributes?.["aria-current"] === "page")
				.map(readTextContent),
		),
		[efs.shortName.text],
	);
});

it("uses ink for table text and headers and uses weight for the header", () => {
	assert.ok(article(storage, efs).some((node) => node.name === "table"));
	const readStyleToken = readFileSync(`${DIST}cloudsoup/cloudsoup.css`, "utf8");
	assert.match(readStyleToken, COMPARISON_COLOR_VAR_INK_PATTERN);
	assert.match(readStyleToken, COMPARISON_THEAD_TH_FONT_PATTERN);
	assert.doesNotMatch(readStyleToken, COMPARISON_RETIRE_DATES_COLOR_PATTERN);
	assert.match(readStyleToken, CHECKED_COLOR_VAR_INK_PATTERN);
});

it("puts the service’s practical sections in order and names each retired feature", () => {
	const nodes = article(storage, efs);
	const headings = nodes
		.filter((node) => node.name === "h2")
		.map(readTextContent);
	assert.deepEqual(headings, [
		"File system",
		"When to use",
		"Rules",
		"Parts",
		"Choosing",
		"Cost",
		"AWS sources",
	]);
	const retired = storage.services.find((card) => card.id === "amazon-s3");
	assert.ok(retired.partNotes.length);
	for (const note of retired.partNotes) {
		assert.ok(
			article(storage, retired).some(
				(node) =>
					node.attributes?.["data-field"] === note.name.ref &&
					readTextContent(node) === note.name.text,
			),
		);
	}
});

it("registers review states for the comparison and area tile and removes quotation states", () => {
	const comparison = "#amazon-efs--file-system-comparison";
	assert.ok(
		registry.states.some(
			({ page, state }) => page === efsPage && state === comparison,
		),
	);
	const table = article(storage, efs).find(
		(node) => node.attributes?.id === comparison.slice(1),
	);
	assert.ok(
		table &&
			[...listMarkupNodes(table)].some(
				(node) => node.attributes?.["aria-current"] === "page",
			),
	);
	const changedStates = registry.states.filter(
		({ page, state }) =>
			(page === cardPage(storage.id, "amazon-s3") &&
				["", "#amazon-s3--parts"].includes(state)) ||
			(page === efsPage && state === "#amazon-efs--throughput-modes"),
	);
	assert.equal(changedStates.length, 3);
	for (const { page, state, shows } of changedStates) {
		assert.doesNotMatch(shows, QUOTATIONS_AWS_TEXT_QUOTED_PATTERN);
		const nodes = elements(page);
		assert.ok(
			nodes.some((node) =>
				state
					? node.attributes?.id === state.slice(1)
					: node.name === "article",
			),
		);
	}
	groupsOn(
		elements(areaPage("business-applications")),
		AREAS.find((area) => area.id === "business-applications"),
		areaPage("business-applications"),
	);
	assert.ok(
		registry.states.some(
			({ page, state }) =>
				page === areaPage("storage") && state === "#ov-file-system",
		),
	);
	assert.ok(!registry.states.some(({ state }) => state.includes("quotes=")));
	assert.ok(
		!Object.values(registry.pages).some((page) =>
			Object.hasOwn(page.params ?? {}, "quotes"),
		),
	);
	assert.ok(
		!sample.some(({ reasons }) =>
			reasons.some((reason) => QUOTES_EXPRESSION.test(reason)),
		),
	);
});
