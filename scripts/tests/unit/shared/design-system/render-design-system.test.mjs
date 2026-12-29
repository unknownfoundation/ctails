import assert from "node:assert/strict";
import { it } from "node:test";
import { gunzipSync } from "node:zlib";
import { compareGeometry } from "../../../../shared/design-system/compare-geometry.mjs";
import { renderDesignSystem } from "../../../../shared/design-system/render-design-system.mjs";
import { products, row, styles } from "./fixtures/design-system-values.mjs";

const NOT_USED_ON_THIS_SITE_PATTERN = /Not used on this site/;

const DIFFERENCE_COUNT_PATTERN = /1 difference<\/a>/;

const MAX_WIDTH_40_REM_PATTERN = /max-width: 40rem/;

const DEFAULT_SRC_NONE_PATTERN = /default-src 'none'/;

const buildPage = (overrides = {}) =>
	renderDesignSystem({
		products,
		rows: [row],
		differences: compareGeometry(styles, [row], products),
		fonts: "",
		description: {
			summary: "Shared elements",
			usage: "<p>Choose a width.</p>",
			sections: [
				{
					id: "shared-controls",
					title: "Shared controls",
					body: "<p>Family sizes.</p>",
				},
			],
		},
		conditions: [
			{
				name: "--condition-phone",
				predicate: "(max-width: 40rem)",
				file: "family/tokens.mjs",
			},
		],
		...overrides,
	});

it("renders deterministic bytes, all axes, the difference and the unused cell", () => {
	const { files, counts } = buildPage();
	assert.deepEqual(files, buildPage().files);
	assert.deepEqual(Object.keys(files), [
		"docs/design-system/index.html",
		"docs/design-system/family.html",
		"docs/design-system/sites.html",
		"docs/design-system/reference.html",
		"docs/design-system/design-system.js",
	]);
	const family = files["docs/design-system/family.html"];
	const reference = files["docs/design-system/reference.html"];
	assert.deepEqual(counts, {
		elements: 1,
		sites: 3,
		states: 1,
		widths: 3,
		modes: 3,
	});
	assert.equal((family.match(/<iframe /g) ?? []).length, 2);
	assert.match(family, NOT_USED_ON_THIS_SITE_PATTERN);
	assert.match(family, DIFFERENCE_COUNT_PATTERN);
	assert.match(reference, MAX_WIDTH_40_REM_PATTERN);
	assert.match(family, DEFAULT_SRC_NONE_PATTERN);
	assert.ok(
		family.includes('href="#buttons-and-questions">Buttons and questions'),
	);
	assert.ok(
		files["docs/design-system/index.html"].includes('id="shared-controls"'),
	);
	const model = JSON.parse(
		gunzipSync(
			Buffer.from(
				JSON.parse(
					files["docs/design-system/design-system.js"]
						.split("const packedModel = ")[1]
						.split(";")[0],
				),
				"base64",
			),
		).toString("utf8"),
	);
	assert.equal(model.markups.length, 1);
	assert.equal(
		model.products[0].rows[0].states[0].markup,
		model.products[1].rows[0].states[0].markup,
	);
});

it("links the four pages and uses the same local script for both specimen grids", () => {
	const { files } = buildPage();
	const names = ["index", "family", "sites", "reference"];
	for (const name of names) {
		const html = files[`docs/design-system/${name}.html`];
		for (const target of names)
			assert.ok(html.includes(`href="${target}.html"`));
		assert.ok(html.includes(`href="${name}.html" aria-current="page"`));
		assert.equal(
			html.includes('src="design-system.js"'),
			["family", "sites"].includes(name),
		);
		assert.equal(html.includes("const packedModel"), false);
	}
});

it("names specimen links with their state and directs difference marks to the affected rows", () => {
	const button = { ...row, name: "Main button" };
	const sampleProducts = products.map((site) => ({
		...site,
		rows: [button],
		siteStyles:
			site.product === "cloudsoup"
				? [
						{
							path: "src/cloudsoup/styles/controls.css",
							css: ".action-button:focus { border-radius: var(--radius-control); }",
						},
					]
				: [],
	}));
	const differences = Array.from({ length: 6 }, (_value, index) => ({
		element: button.name,
		property: `--space-${index}`,
		values: { cloudsoup: "1rem", cloudforest: "2rem" },
	}));
	const { files } = buildPage({
		products: sampleProducts,
		rows: [button],
		differences,
	});
	const family = files["docs/design-system/family.html"];
	const sites = files["docs/design-system/sites.html"];
	const reference = files["docs/design-system/reference.html"];
	assert.ok(family.includes('id="buttons-and-questions-main-button-focus"'));
	assert.ok(
		sites.includes(
			'href="family.html#buttons-and-questions-main-button-focus">Main button · Focus</a>',
		),
	);
	assert.ok(
		family.includes(
			'href="reference.html#difference-main-button" aria-label="Main button · 6 differences">● 6 differences</a>',
		),
	);
	assert.ok(
		reference.includes('id="difference-main-button"><td>Main button</td>'),
	);
	assert.equal(reference.split('id="difference-main-button"').length, 2);
});

it("links a site shape to the state its own site draws when the first site lacks that state", () => {
	const surface = {
		name: "Card and panel surface",
		group: "Surfaces",
		files: ["styles/surfaces.css"],
	};
	const card = { name: "Card", markup: '<div class="card-surface">Card</div>' };
	const panel = {
		name: "Panel",
		markup: '<section class="panel">Panel</section>',
	};
	const forestRow = { ...surface, states: [card, panel] };
	const sampleProducts = [
		{ ...products[0], missing: [], rows: [{ ...surface, states: [card] }] },
		{ ...products[1], missing: [], rows: [{ ...surface, states: [card] }] },
		{
			...products[2],
			missing: [],
			rows: [forestRow],
			siteStyles: [
				{
					path: "src/cloudforest/styles/page.css",
					css: ".panel { border-radius: var(--radius-2); }",
				},
			],
		},
	];
	const { files } = buildPage({
		products: sampleProducts,
		rows: [{ ...surface, states: [card] }],
		differences: [],
	});
	const family = files["docs/design-system/family.html"];
	const sites = files["docs/design-system/sites.html"];
	assert.ok(family.includes('id="surfaces-card-and-panel-surface-panel"'));
	assert.ok(
		sites.includes(
			'href="family.html#surfaces-card-and-panel-surface-panel">Card and panel surface · Panel</a>',
		),
	);
});
