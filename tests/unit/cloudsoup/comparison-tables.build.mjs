// The comparison tables of the built reference: figures stand as figures without a bar, a group's rows are plain, and its
// row names remain readable without navigation.
import { findScriptAddress } from "../../../scripts/shared/delivery/script-addresses.mjs";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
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

const readStyleToken = readFileSync(DIST + "cloudsoup/cloudsoup.css", "utf8");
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
				body !== undefined &&
				/\.type-(?:row|more|single)|\.comparison (?:tbody|tr|th|td)|\.comparison tr/.test(
					selector,
				),
		)
		.map(([selector, body]) => ({ selector: selector.trim(), body }));

describe("comparison tables", () => {
	it("retain the named scroll region with no accent edge or arrow", () => {
		const source = readFileSync(
			findScriptAddress(DIST + "cloudsoup/app.js"),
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
		assert.doesNotMatch(
			readStyleToken,
			/\.table-frame\.scrolls|data-scroll-cue/,
		);
		assert.doesNotMatch(source, /classList\.(?:add|remove)\(['"]scrolls/);
	});

	it("reserve a thin native scrollbar rail for an overflowing comparison", () => {
		assert.ok(
			/\.table-frame\[data-overflows\]\s*\{[^}]*overflow-x:\s*scroll/.test(
				readStyleToken,
			),
			"overflowing frames force a scrollbar",
		);
		assert.ok(
			/\.table-frame::-webkit-scrollbar\s*\{[^}]*height:\s*var\(--comparison-scrollbar\)/.test(
				readStyleToken,
			),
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
					nodes.filter((node) =>
						/--(?:lo|hi)\b/.test(node.attributes?.style ?? ""),
					).length,
					0,
					card.id,
				);
			}
		assert.ok(tables > 0);
		assert.doesNotMatch(
			readStyleToken,
			/\.track\b|\.fill\b|--soup-track|--fill-min/,
		);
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
					!value ||
					!column.unit ||
					!measured.includes(column.kind) ||
					!Number.isFinite(value.maximum)
				)
					continue;
				const cell = nodes.find(
					(node) =>
						node.attributes?.id ===
						buildDomId(row.type + ":" + column.attribute),
				);
				assert.ok(
					cell && hasClass(cell, "numeric"),
					row.type + " " + column.attribute,
				);
				const shown = [...readNodes(cell)].find(
					(node) => node.attributes?.["data-field"] === value.text.ref,
				);
				assert.equal(
					readTextContent(shown).trim(),
					value.text.text,
					row.type + " " + column.attribute,
				);
				figures++;
			}
		assert.ok(figures > 0);
		assert.match(
			readStyleToken,
			/\.comparison td\.numeric\s*\{[^}]*white-space:\s*nowrap/,
		);
		assert.match(
			readStyleToken,
			/\.comparison \.cell-figure\s*\{[^}]*tabular-nums/,
		);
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
								buildDomId(card.id, group.id + "-comparison"),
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
});
