// The comparison tables of the built reference: figures stand as figures without a bar, a group's rows are plain, and its
// row names remain readable without navigation.
import { findScriptAddress } from "../../../scripts/shared/delivery/script-addresses.mjs";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { it } from "node:test";
import { areas as AREAS } from "../../../src/cloudsoup/build/content/read-reference.mjs";
import { buildCardPagePath as cardPage } from "../../../src/cloudsoup/build/paths.mjs";
import { buildDomId } from "../../../src/shared/addresses/addresses.mjs";
import {
	readTextContent,
	listMarkupNodes as readNodes,
} from "../../../src/shared/build/html.mjs";
import {
	built,
	cardArticle,
	DIST,
} from "../../support/cloudsoup/page-records.mjs";

const COMPARISON_CELL_FIGURE_TABULAR_PATTERN =
	/\.comparison \.cell-figure\s*\{[^}]*tabular-nums/;
const TYPE_ROW_MORE_SINGLE_PATTERN =
	/\.type-(?:row|more|single)|\.comparison (?:tbody|tr|th|td)|\.comparison tr/;
const TABLE_FRAME_SCROLLS_DATA_PATTERN =
	/\.table-frame\.scrolls|data-scroll-cue/;
const CLASS_LIST_ADD_REMOVE_SCROLLS_PATTERN =
	/classList\.(?:add|remove)\(['"]scrolls/;
const TABLE_FRAME_DATA_OVERFLOWS_PATTERN =
	/\.table-frame\[data-overflows\]\s*\{[^}]*overflow-x:\s*scroll/;
const TABLE_FRAME_WEBKIT_SCROLLBAR_PATTERN =
	/\.table-frame::-webkit-scrollbar\s*\{[^}]*height:\s*var\(--comparison-scrollbar\)/;
const LO_HI_PATTERN = /--(?:lo|hi)\b/;
const TRACK_FILL_SOUP_MIN_PATTERN =
	/\.track\b|\.fill\b|--soup-track|--fill-min/;
const COMPARISON_TD_NUMERIC_WHITE_PATTERN =
	/\.comparison td\.numeric\s*\{[^}]*white-space:\s*nowrap/;

const readStyleToken = readFileSync(`${DIST}cloudsoup/cloudsoup.css`, "utf8");
const hasClass = (node, name) =>
	node?.attributes?.class?.split(" ").includes(name);
const storage = AREAS.find((area) => area.id === "storage");
const ebs = storage.services.find((card) => card.id === "amazon-ebs");
const measured = ["number", "range"];
const CURRENT_PAGE = "page";
// the page's own ground, the one a row may take where a column that stays must hide what scrolls under it
const PAGE_GROUND = "var(--paper)";
// the rules of the stylesheet whose selectors name a row or a cell of a comparison, with their declarations
const tableRules = () =>
	readStyleToken
		.split("}")
		.map((rule) => rule.split("{"))
		.filter(
			([selector, body]) =>
				body !== undefined && TYPE_ROW_MORE_SINGLE_PATTERN.test(selector),
		)
		.map(([selector, body]) => ({ selector: selector.trim(), body }));

it("retain the named scroll region with no accent edge or arrow", () => {
	const source = readFileSync(
		findScriptAddress(`${DIST}cloudsoup/app.js`),
		"utf8",
	);
	const article = cardArticle(built(cardPage(storage.id, ebs.id)), ebs);
	const frames = [...readNodes(article)].filter((node) =>
		hasClass(node, "table-frame"),
	);
	assert.ok(frames.length > 0);
	for (const { attributes } of frames) {
		assert.equal(attributes.role, "region");
		assert.ok(attributes["aria-labelledby"]);
		assert.equal(attributes["data-scroll-cue"], undefined);
	}
	assert.doesNotMatch(readStyleToken, TABLE_FRAME_SCROLLS_DATA_PATTERN);
	assert.doesNotMatch(source, CLASS_LIST_ADD_REMOVE_SCROLLS_PATTERN);
});

it("reserve a thin native scrollbar rail for an overflowing comparison", () => {
	assert.ok(
		TABLE_FRAME_DATA_OVERFLOWS_PATTERN.test(readStyleToken),
		"overflowing frames force a scrollbar",
	);
	assert.ok(
		TABLE_FRAME_WEBKIT_SCROLLBAR_PATTERN.test(readStyleToken),
		"the scrollbar box has a token height",
	);
});

it("draw no bar, track or scale under a figure on any page, and no style of one", () => {
	let tables = 0;
	for (const area of AREAS)
		for (const card of area.services) {
			const nodes = [
				...readNodes(cardArticle(built(cardPage(area.id, card.id)), card)),
			];
			tables += nodes.filter((node) => node.name === "table").length;
			assert.deepEqual(
				nodes.filter(
					(node) => hasClass(node, "track") || hasClass(node, "fill"),
				).length,
				0,
				card.id,
			);
			assert.deepEqual(
				nodes.filter((node) => LO_HI_PATTERN.test(node.attributes?.style ?? ""))
					.length,
				0,
				card.id,
			);
		}
	assert.ok(tables > 0);
	assert.doesNotMatch(readStyleToken, TRACK_FILL_SOUP_MIN_PATTERN);
});

it("keep every figure of a column of figures as the data writes it, aligned as a figure", () => {
	const record = ebs.panels.parts.find(
		(section) => section.form === "types" && section.table,
	);
	const nodes = [
		...readNodes(cardArticle(built(cardPage(storage.id, ebs.id)), ebs)),
	];
	let figures = 0;
	for (const row of record.table.rows)
		for (const [index, value] of row.cells.entries()) {
			const column = record.table.columns[index];
			if (
				!(
					value &&
					column.unit &&
					measured.includes(column.kind) &&
					Number.isFinite(value.maximum)
				)
			)
				continue;
			const cell = nodes.find(
				(node) =>
					node.attributes?.id === buildDomId(`${row.type}:${column.attribute}`),
			);
			assert.ok(
				cell && hasClass(cell, "numeric"),
				`${row.type} ${column.attribute}`,
			);
			const shown = [...readNodes(cell)].find(
				(node) => node.attributes?.["data-field"] === value.text.ref,
			);
			assert.equal(
				readTextContent(shown).trim(),
				value.text.text,
				`${row.type} ${column.attribute}`,
			);
			figures++;
		}
	assert.ok(figures > 0);
	assert.match(readStyleToken, COMPARISON_TD_NUMERIC_WHITE_PATTERN);
	assert.match(readStyleToken, COMPARISON_CELL_FIGURE_TABULAR_PATTERN);
});

it("shows every comparison row name as text and marks the current row", () => {
	let tables = 0;
	for (const area of AREAS)
		for (const group of area.groups.filter((candidate) => candidate.table)) {
			for (const member of group.table.rows) {
				const card = area.services.find(
					(candidate) => candidate.id === member.type,
				);
				const at = cardPage(area.id, card.id);
				const article = cardArticle(built(at), card);
				const comparison = [...readNodes(article)].find(
					(node) =>
						node.name === "section" &&
						hasClass(node, "group-comparison") &&
						node.attributes.id ===
							buildDomId(card.id, `${group.id}-comparison`),
				);
				assert.ok(comparison, card.id);
				tables++;
				const heads = [...readNodes(comparison)].filter(
					(node) => node.name === "th" && node.attributes.scope === "row",
				);
				assert.equal(heads.length, group.table.rows.length, card.id);
				for (const [index, row] of group.table.rows.entries()) {
					const anchors = [...readNodes(heads[index])].filter(
						(node) => node.name === "a",
					);
					assert.deepEqual(anchors, [], row.type);
					assert.equal(readTextContent(heads[index]).trim(), row.name.text);
					assert.equal(
						[...readNodes(heads[index])].filter(
							(node) => node.attributes?.["aria-current"] === CURRENT_PAGE,
						).length,
						Number(row.type === card.id),
						card.id,
					);
				}
				assert.equal(
					[...readNodes(comparison)].filter(
						(node) => node.attributes?.["aria-current"],
					).length,
					1,
					card.id,
				);
			}
		}
	assert.ok(tables > 0);
});

it("give no row or cell a ground of its own, coloured or grey: the name column that stays takes the page's own", () => {
	const rules = tableRules();
	assert.ok(rules.length > 0, "no rule of a comparison row was read");
	const grounds = rules.flatMap(({ selector, body }) =>
		[...body.matchAll(/(?:^|[;\s])background(?:-color)?\s*:\s*([^;]+)/g)].map(
			(match) => [selector, match[1].trim()],
		),
	);
	assert.deepEqual(
		grounds.filter(([, value]) => value !== PAGE_GROUND),
		[],
	);
});
