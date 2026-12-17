// Semantics of the shipped card, terms and search. Geometry, speech and colours need the browser probes.
import { resolveSourceUrl } from "../../../scripts/shared/testing/roots.mjs";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";
import { runInNewContext } from "node:vm";
import { moduleBody } from "../tests-lib/browser-module.mjs";
import { builtDocument } from "../tests-lib/built-document.mjs";
import {
	parse,
	listMarkupNodes,
	readAncestors,
	readTextContent,
} from "../../../src/shared/build/html.mjs";
import { allocateComparisonWidths } from "../../../src/cloudsoup/engine/allocate-comparison-widths.mjs";
import { buildSearchIndex as searchIndex } from "../../../src/cloudsoup/pages/search-index.mjs";

const read = (path) =>
	readFileSync(resolveSourceUrl("src/cloudsoup/" + path), "utf8");
const nodes = (path) => [
	...listMarkupNodes(
		parse(read("../../dist/cloudsoup/" + path + "index.html")),
	),
];
const card = nodes("storage/amazon-efs/");
const hasClass = (node, cls) =>
	(node.attributes?.class ?? "").split(" ").includes(cls);
const inside = (node, name) =>
	[...readAncestors(node.parent)].some((n) => n.name === name);
const css = read("../../dist/cloudsoup/cloudsoup.css");

describe("Soup accessibility review", () => {
	it("N1 reserves scroll padding and lets the kind tabs wrap at their content widths", () => {
		assert.ok(/scroll-padding-(top|block-start)\s*:/.test(css));
		assert.ok(
			/\.marks ul\s*\{[^}]*display:\s*flex;[^}]*flex-wrap:\s*wrap/.test(css),
		);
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
			hasClass(n, "dw"),
		)) {
			assert.ok(
				[...readAncestors(letter)].some(
					(n) => n.attributes?.["aria-hidden"] === "true",
				),
			);
		}
	});
	it("tabs from the field to the first result and back, including a no-card link", () => {
		for (const noCard of [false, true]) {
			const field = { value: noCard ? "devops" : "s3" },
				first = {},
				clear = {},
				sideLink = {},
				footer = {};
			const stops = [field, clear, sideLink, first, footer];
			const page = {
				about: { open: false },
				drawerOpen: false,
				searchOpen: false,
				INERT: "[inert]",
				pageDocument: { activeElement: field },
				drop: { contains: (el) => el === first },
				find: field,
				LINK: "a[href]",
				registerPageLayerCloser: (close) => {
					page.closeLayer = close;
				},
				observeKeyboardFocus: (moveFocus) => {
					page.moveFocus = moveFocus;
				},
			};
			page.$$ = (_, parent) => (parent === page.drop ? [first] : stops);
			for (const stop of stops)
				Object.assign(stop, {
					tabIndex: 0,
					closest: () => null,
					getClientRects: () => [{}],
					focus() {
						page.pageDocument.activeElement = stop;
					},
				});
			runInNewContext(
				moduleBody(read("features/phone-layers/managers/layer-keys.mjs")) +
					"\nbindLayerKeys();",
				page,
			);
			for (const [shiftKey, target] of [
				[false, first],
				[true, field],
			]) {
				let prevented = false;
				page.moveFocus({
					key: "Tab",
					shiftKey,
					preventDefault() {
						prevented = true;
					},
				});
				assert.ok(prevented);
				assert.equal(page.pageDocument.activeElement, target);
			}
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
			assert.doesNotMatch(row.html, /role="status"/);
	});
	it("defines forced-colour names, current states and control edges", () => {
		const rules = [
			...css.matchAll(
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
			".icon-btn",
		])
			assert.ok(rules.includes(selector), selector);
	});
	it("gives every panel a second-level heading and each nested section a third-level heading", () => {
		const groups = card.filter(
			(n) => hasClass(n, "kind-head") || hasClass(n, "sec-head"),
		);
		assert.ok(groups.length > 0);
		for (const group of groups) {
			const heading = group.children.find((n) => /^h\d$/.test(n.name));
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
	it("B1 keeps a full target on the footer maker link", () => {
		for (const s of [".ft-maker", ".ft-link"]) {
			assert.ok(
				css.split("}").some(
					(rule) =>
						/min-(?:height|block-size):\s*var\(--target\)/.test(
							rule.slice(rule.lastIndexOf("{") + 1),
						) &&
						rule
							.slice(0, rule.lastIndexOf("{"))
							.trim()
							.split(/,\s*/)
							.some((sel) => sel.endsWith(s)),
				),
				s,
			);
		}
	});
	it("names tables by their headings and adds the frame stop only on overflow", () => {
		const tables = card.filter((n) => n.name === "table");
		assert.ok(tables.length);
		for (const table of tables) {
			assert.equal(
				table.attributes["aria-labelledby"],
				table.parent.attributes["aria-labelledby"],
			);
			assert.equal(table.parent.attributes.tabindex, undefined);
		}
		const pageDocument = builtDocument(
			'<div><table><thead><tr><th>Kind</th></tr></thead><tbody><tr class="ty-row"><td>Standard</td></tr></tbody></table></div>',
		);
		const frame = pageDocument.querySelector("div");
		const table = frame.querySelector("table");
		table.tHead = table.querySelector("thead");
		table.tHead.rows = [{ cells: table.tHead.querySelectorAll("th") }];
		table.querySelector(".ty-row").cells = table.querySelectorAll("td");
		frame.clientWidth = 100;
		frame.scrollWidth = 101;
		Object.defineProperty(frame, "tabIndex", {
			set(value) {
				frame.setAttribute("tabindex", value);
			},
		});
		const fitTable = runInNewContext(
			moduleBody(
				read("features/reference/managers/fit-comparison-tables.mjs"),
			) + "\nfitTable;",
			{
				pageDocument,
				$: (selector, element) => element.querySelector(selector),
				$$: (selector, element) => element.querySelectorAll(selector),
				getComputedStyle: () => ({ position: "static" }),
				measureComparisonColumn: () => ({ minimum: 101, preferred: 101 }),
				allocateComparisonWidths,
			},
		);
		assert.equal(frame.getAttribute("tabindex"), null);
		fitTable(frame);
		assert.equal(frame.getAttribute("tabindex"), "0");

		frame.clientWidth = 101;
		fitTable(frame);
		assert.equal(frame.getAttribute("tabindex"), null);
	});
	it("cycles between the first and last actions inside the drawer and skips inert controls", () => {
		const drawer = {};
		const page = {
			INERT: "[inert]",
			servicesButton: { addEventListener() {} },
			$: (selector) => (selector === "#drawer" ? drawer : null),
			pageDocument: {},
			topbar: { children: [] },
			main: null,
			bar: null,
			siteBar: null,
			side: null,
			search: null,
			foot: null,
		};
		const control = (inert) => ({
			closest: () => (inert ? {} : null),
			getClientRects: () => [{}],
			focus() {
				page.pageDocument.activeElement = this;
			},
		});
		const [opener, search, last] = [
			control(false),
			control(true),
			control(false),
		];
		page.$$ = (_selector, scope) => {
			assert.equal(scope, drawer);
			return [opener, last, search];
		};
		page.readPageNotices = () => ({ controls: () => [] });
		runInNewContext(
			moduleBody(read("features/phone-layers/managers/phone-layers.mjs")) +
				"\nbindPhoneLayers();",
			page,
		);
		for (const [from, shiftKey, to] of [
			[last, false, opener],
			[opener, true, last],
		]) {
			page.pageDocument.activeElement = from;
			page.trap({ key: "Tab", shiftKey, preventDefault() {} }, drawer);
			assert.equal(page.pageDocument.activeElement, to);
		}
	});
	it("keeps both page-ending landmarks after main", () => {
		for (const n of card.filter(
			(n) => n.name === "footer" || n.attributes?.id === "bar",
		))
			assert.ok(!inside(n, "main"));
	});
	it("initially hides the script-only About button", () => {
		assert.ok(
			Object.hasOwn(
				card.find((n) => hasClass(n, "ft-about")).attributes,
				"hidden",
			),
		);
	});
});
