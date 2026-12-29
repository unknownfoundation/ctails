import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { it } from "node:test";
import { gunzipSync } from "node:zlib";
import { PAGE_ASSETS } from "../../../scripts/build/render-pages/settings.mjs";
import { resolveSourceUrl } from "../../../scripts/shared/testing/roots.mjs";
import { readPageInputs } from "../../../src/cloudforest/build/page-inputs.mjs";
import { buildParts } from "../../../src/cloudforest/build/templates/compose-pages.mjs";
import {
	listMarkupNodes,
	parseHtml,
	readTextContent,
} from "../../../src/shared/build/html.mjs";
import { signs } from "../../fixtures/cloudsoup/reference-presentation.mjs";

const read = (file) => readFileSync(resolveSourceUrl(file), "utf8");

const NUMBERED_ANCHOR = /\d/;

// HTML separates class names by any of these, so a tab must not hide a name.
const CLASS_SEPARATORS = /[\t\n\f\r ]+/;

const nodes = (markup) => [...listMarkupNodes(parseHtml(markup))];

const hasClasses = (markup, classes) =>
	nodes(markup).some((node) =>
		classes.every((name) =>
			node.attributes?.class?.split(CLASS_SEPARATORS).includes(name),
		),
	);

const pages = Object.fromEntries(
	["index.html", "family.html", "sites.html", "reference.html"].map((name) => [
		name,
		nodes(read(`docs/design-system/${name}`)),
	]),
);
const designSystem = [...pages["family.html"], ...pages["sites.html"]];

const model = JSON.parse(
	gunzipSync(
		Buffer.from(
			JSON.parse(
				read("docs/design-system/design-system.js")
					.split("const packedModel = ")[1]
					.split(";")[0],
			),
			"base64",
		),
	).toString("utf8"),
);

const forest = read("dist/cloudforest/index.html");

const soup = read("dist/cloudsoup/index.html");

const letterTile = signs.renderServiceIcon(
	{ icon: null, name: { text: "AWS Wren", ref: "made#wren.name" } },
	32,
	"cloudsoup/index.html",
);

for (const { product, name, classes, markup, isUsed } of [
	{
		product: "cloudsoup",
		name: "Letter tile",
		classes: ["well", "letter-tile"],
		markup: letterTile,
		isUsed: true,
	},
	{
		product: "cloudforest",
		name: "Scrollbar",
		classes: ["dialog-sheet"],
		markup: forest,
		isUsed: true,
	},
	{
		product: "cloudsoup",
		name: "Timer",
		classes: ["timer"],
		markup: soup,
		isUsed: false,
	},
]) {
	it(`lists ${name} as ${isUsed ? "used" : "unused"} in ${product} according to its actual markup`, () => {
		assert.equal(hasClasses(markup, classes), isUsed);
		const productIndex = model.products.findIndex(
			(site) => site.product === product,
		);
		const rowIndex = model.products[productIndex].rows.findIndex(
			(entry) => entry.name === name,
		);
		assert.ok(rowIndex >= 0);
		const row = model.products[productIndex].rows[rowIndex];
		assert.ok(row.states.length > 0);
		const frames = designSystem.filter(
			(node) =>
				node.name === "iframe" &&
				node.attributes["data-product"] === String(productIndex) &&
				node.attributes["data-row"] === String(rowIndex),
		);
		assert.equal(frames.length, isUsed ? row.states.length : 0);
		if (isUsed) {
			for (const state of row.states)
				assert.ok(hasClasses(model.markups[state.markup], classes), state.name);
		}
	});
}

it("shows the Forest ending panel with the class the site draws", () => {
	readPageInputs();
	assert.ok(
		hasClasses(buildParts(PAGE_ASSETS).end.markup, ["panel", "end-misses"]),
	);
	const product = model.products.find((site) => site.product === "cloudforest");
	const row = product.rows.find(
		(entry) => entry.name === "Card and panel surface",
	);
	const panel = row.states.find((state) => state.name === "Panel");
	assert.ok(hasClasses(model.markups[panel.markup], ["panel"]));
	assert.equal(
		hasClasses(model.markups[panel.markup], ["panel-surface"]),
		false,
	);
});

it("links Forest's panel shape to the Panel state Forest draws", () => {
	const links = pages["sites.html"]
		.filter((node) => node.name === "a")
		.map(({ attributes }) => attributes.href);
	assert.ok(
		links.includes("family.html#surfaces-card-and-panel-surface-panel"),
	);
});

it("credits the family sign rule to the Forest row that really draws it, not to a row made for the check", () => {
	// Drawings are packed apart from their markup.
	const drawing = /specimen-drawing:(\d+)/g;
	const drawsSign = (state) =>
		hasClasses(
			model.markups[state.markup].replace(
				drawing,
				(_match, index) => model.drawings[Number(index)],
			),
			["sign"],
		);
	const claimsService = (entry) => entry.files.includes("controls/service.css");
	for (const site of model.products)
		for (const entry of site.rows.filter(
			(row) => claimsService(row) && !row.product,
		))
			assert.equal(
				entry.states.some(drawsSign),
				false,
				`${site.product}: the family row "${entry.name}" draws .sign`,
			);
	const forestModel = model.products.find(
		(site) => site.product === "cloudforest",
	);
	assert.ok(
		forestModel.rows.some(
			(entry) =>
				claimsService(entry) && entry.product && entry.states.some(drawsSign),
		),
	);
});

it("the four pages connect every named section, specimen and difference link to its target", () => {
	for (const [page, markup] of Object.entries(pages)) {
		const ids = markup.flatMap(({ attributes }) =>
			attributes?.id ? [attributes.id] : [],
		);
		assert.equal(ids.length, new Set(ids).size, page);
		assert.ok(ids.length > 0, page);
		assert.ok(
			ids.every((id) => !NUMBERED_ANCHOR.test(id)),
			page,
		);
		const links = markup.filter((node) => node.name === "a");
		const navigation = links.filter(({ attributes }) =>
			Object.hasOwn(pages, attributes.href),
		);
		assert.deepEqual(
			navigation.map(({ attributes }) => attributes.href),
			Object.keys(pages),
		);
		assert.deepEqual(
			navigation
				.filter(({ attributes }) => attributes["aria-current"] === "page")
				.map(({ attributes }) => attributes.href),
			[page],
		);
		for (const link of links) {
			const [path, anchor] = link.attributes.href.split("#");
			if (!anchor) continue;
			const target = pages[path || page].find(
				({ attributes }) => attributes?.id === anchor,
			);
			assert.ok(target, `${page}: ${link.attributes.href}`);
			if (path === "family.html" || path === "sites.html") {
				const specimen = [...listMarkupNodes(target)].find(
					(node) => node.name === "iframe",
				);
				assert.ok(specimen, link.attributes.href);
				const title = specimen.attributes.title
					.split(" · ")
					.slice(0, 2)
					.join(" · ");
				assert.equal(readTextContent(link), title);
			}
			if (link.attributes.class === "mark") {
				const name = link.parent.children[0].text.trim();
				assert.equal(readTextContent(target.children[0]), name);
			}
		}
	}
});
