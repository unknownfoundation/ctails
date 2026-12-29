import assert from "node:assert/strict";
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { it } from "node:test";
import { listMarkupNodes, parseHtml } from "../../../src/shared/build/html.mjs";
import {
	listTopLevelDelimiters,
	readCssWithoutComments,
	readDeclarations,
} from "../../../scripts/shared/delivery/css-declarations.mjs";

const readSite = (product, files = [`${product}.css`]) =>
	files.flatMap((file) =>
		readDeclarations(
			readFileSync(
				new URL(`../../../dist/${product}/${file}`, import.meta.url),
				"utf8",
			),
		),
	);

const forest = readSite("cloudforest", [
	"cloudforest.css",
	"components.css",
	"table.css",
	"screens.css",
]);

const balloon = readSite("cloudballoon");

const soup = readSite("cloudsoup");

const sunset = readSite("cloudsunset");

const values = (rules, property, subject) =>
	rules
		.filter((rule) => rule.property === property && subject(rule.selector))
		.map((rule) => rule.value);

const exact = (name) => (selector) => selector === name;

it("each site's pages have one banner landmark in every layout, containing the family bar", () => {
	for (const product of [
		"cloudsoup",
		"cloudballoon",
		"cloudforest",
		"cloudsunset",
	]) {
		const folder = new URL(`../../../dist/${product}/`, import.meta.url);
		const pages = readdirSync(folder, {
			recursive: true,
			withFileTypes: true,
		}).filter((entry) => entry.isFile() && entry.name.endsWith(".html"));

		assert.ok(pages.length > 0, product);
		for (const entry of pages) {
			const path = join(entry.parentPath, entry.name);
			const html = readFileSync(path, "utf8");
			// Include the hidden phone header: it becomes visible and receives the
			// masthead when Soup switches layouts.
			const banners = [...listMarkupNodes(parseHtml(html))].filter((node) => {
				if (node.name !== "header") return false;
				for (let ancestor = node.parent; ancestor; ancestor = ancestor.parent) {
					if (
						["article", "aside", "main", "nav", "section"].includes(
							ancestor.name,
						)
					)
						return false;
				}

				return true;
			});

			assert.equal(banners.length, 1, path);
			assert.ok(
				banners[0].children.some(
					(node) => node.name === "nav" && node.attributes.class === "fam",
				),
				path,
			);
		}
	}
});

it("setup options use family padding and compact gaps only on short phone settings", () => {
	assert.deepEqual(values(forest, "--press-padding", exact(".set-choice")), [
		"var(--button-compact-padding)",
	]);
	const compactSettings =
		'.set:is([data-game=ladder],[data-game=last-card],[data-game=collect])[data-page="2"]';
	assert.deepEqual(
		forest
			.filter(({ property }) => property === "--window-row-gap")
			.map(({ selector, value }) => ({ selector, value })),
		[
			{ selector: ":root", value: "var(--space-4)" },
			{ selector: compactSettings, value: "var(--window-compact-row-gap)" },
			{ selector: ">.set-foot", value: "var(--control-gap)" },
		],
	);

	const tableCss = readCssWithoutComments(
		readFileSync(
			new URL("../../../dist/cloudforest/table.css", import.meta.url),
			"utf8",
		),
	);
	const scopes = [],
		compactScopes = [];
	let start = 0;
	for (const index of listTopLevelDelimiters(tableCss, "{};")) {
		if (tableCss[index] === "{") {
			const selector = tableCss.slice(start, index).trim();
			if (selector === compactSettings) compactScopes.push([...scopes]);
			scopes.push(selector);
		} else if (tableCss[index] === "}") scopes.pop();
		start = index + 1;
	}
	assert.deepEqual(compactScopes, [
		[
			"@layer cloud",
			"@scope(:root[data-screen-class=phone])",
			"@media(max-height:50rem)",
		],
	]);
});

it("phone area rows use the same inset as other compact press faces", () => {
	assert.ok(
		values(balloon, "--press-padding", exact(".quiz-row")).includes(
			"var(--button-compact-padding)",
		),
	);
});

it("choice marks and pick counts have one family geometry in both games", () => {
	assert.deepEqual(
		values(forest, "inline-size", (selector) =>
			selector.endsWith(">.choice-mark"),
		),
		[],
	);
	assert.deepEqual(
		values(forest, "--choice-height", exact(".question-window .choice-item")),
		[],
	);
	assert.deepEqual(
		values(forest, "font", exact(".pick-count")),
		values(balloon, "font", exact(".pick-count")),
	);
});

it("small service frames use the one family frame size and site corners", () => {
	for (const rules of [soup, balloon, sunset, forest]) {
		assert.ok(
			values(
				rules,
				"border-radius",
				(selector) =>
					selector.includes(".service-icon") && selector.includes(".well"),
			).includes("var(--service-frame-corner, var(--radius-1))"),
		);
	}
});

it("the rules link has the shared quiet chip geometry", () => {
	assert.ok(
		values(
			forest,
			"min-block-size",
			(selector) =>
				selector.includes(".source-link") && selector.includes(".game-rules"),
		).includes("var(--link-chip-height)"),
	);
	assert.deepEqual(
		values(forest, "padding-inline", exact(".game .game-rules")),
		[],
	);
});

it("reading scrollbars and footer targets come from the family", () => {
	for (const rules of [soup, balloon, forest, sunset]) {
		assert.ok(
			values(rules, "scrollbar-width", (selector) =>
				selector.includes(".dialog-sheet-body"),
			).includes("var(--thin-scrollbar-width)"),
		);
		assert.ok(
			values(
				rules,
				"min-block-size",
				(selector) =>
					selector.includes(".foot-maker") && selector.includes(".foot-link"),
			).includes("var(--target)"),
		);
	}
});

it("the quiz confirmation and continuation use the same action rule and card depth", () => {
	assert.ok(
		values(
			balloon,
			"border-block-start",
			(selector) =>
				selector.includes(".dialog-sheet-foot") &&
				selector.includes(".question-actions"),
		).includes("var(--line) solid var(--local-well)"),
	);
	assert.deepEqual(
		values(balloon, "border-block-start", (selector) =>
			selector.startsWith(".question-actions"),
		),
		[],
	);
	assert.ok(
		values(balloon, "box-shadow", exact(".card-surface")).includes(
			"var(--sheet-shadow)",
		),
	);
	assert.ok(
		values(balloon, "box-shadow", exact(".foot")).includes(
			"var(--sheet-shadow)",
		),
	);
	assert.deepEqual(
		values(
			balloon,
			"box-shadow",
			(selector) =>
				selector.includes(".question .card-surface") &&
				selector.includes(".end-card"),
		),
		[],
	);
});

const sourceRules = (path) =>
	readDeclarations(
		readCssWithoutComments(
			readFileSync(new URL(`../../../src/${path}`, import.meta.url), "utf8"),
		),
	);

it("Forest uses the family ink and reading weight for unavailable choices", () => {
	const disabled = (selector) =>
		selector.includes(".choice-mark:disabled") &&
		selector.includes(">.choice-face");
	assert.deepEqual(values(forest, "color", disabled), ["var(--local-soft)"]);
	assert.deepEqual(values(forest, "font-weight", disabled), [
		"var(--text-weight)",
	]);
	assert.deepEqual(
		values(forest, "--local-soft", exact(".question-window .choice-item")),
		["var(--paper-muted)"],
	);
	assert.deepEqual(values(forest, "--text-weight", exact(":root")), ["400"]);
	assert.deepEqual(
		values(
			forest,
			"text-decoration",
			(selector) =>
				selector.includes(".choice-mark:disabled") &&
				selector.endsWith(".choice-text"),
		),
		["line-through"],
	);
});

it("Forest choice-list geometry and question footer padding have a single shared home", () => {
	const local = sourceRules("cloudforest/features/table/views/question.css");
	assert.deepEqual(
		local.filter(({ selector }) => selector === ".question-window .choices"),
		[],
	);
	assert.deepEqual(
		values(
			local,
			"padding-block-start",
			exact(".question-window .question-actions"),
		),
		[],
	);
	assert.deepEqual(values(forest, "grid-template-columns", exact(".choices")), [
		"minmax(0,1fr)",
	]);
	assert.ok(
		values(
			forest,
			"padding-block-start",
			(selector) =>
				selector.includes(".dialog-sheet-foot") &&
				selector.includes(".question-actions"),
		).includes("var(--window-row-gap)"),
	);
});

it("Balloon letter tiles use the shared service SVG display rule", () => {
	const local = sourceRules("cloudballoon/features/quiz/views/home.css");
	assert.deepEqual(
		values(local, "display", exact(".service-icon.letter-tile svg")),
		[],
	);
	assert.ok(
		values(
			balloon,
			"display",
			(selector) =>
				selector.includes(".service-icon") &&
				selector.includes(".well") &&
				selector.includes("svg"),
		).includes("block"),
	);
});
