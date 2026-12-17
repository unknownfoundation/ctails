import assert from "node:assert/strict";
import { join } from "node:path";
import { it } from "node:test";
import { gzipSync } from "node:zlib";
import { FAMILY_ASSET_PATHS } from "../../../../shared/config/asset-paths.mjs";
import { buildPageResourceGraph } from "../../../../shared/delivery/build-page-resource-graph.mjs";
import { PAGE_RESOURCES } from "../../../../shared/delivery/page-resources.mjs";
import { calculateTextOrder } from "../../../../shared/repository/calculate-text-order.mjs";
import { prepareDeliveryBytes } from "../../../../shared/testing/fixtures/delivery-byte-values.mjs";
import { listInlineNoteInputs } from "../../../../shared/testing/fixtures/inline-script-values.mjs";

const dist = "/prepared-build/dist";
const prepareGraph = (entries, manifest = {}) => {
	const files = prepareDeliveryBytes(dist, entries);
	const read = buildPageResourceGraph(dist, manifest, {
		resources: PAGE_RESOURCES,
		assets: FAMILY_ASSET_PATHS,
		files,
	});
	return (page) => read(join(dist, page));
};
const consumedPages = (pages, changedFiles) =>
	pages
		.filter(({ graph }) =>
			changedFiles.some((file) => graph.sizes.has(join(dist, file))),
		)
		.map(({ page }) => page);

it("lists markup resources from source sets, SVG links, video, styles and board views", () => {
	const page = "cloudforest/index.html";
	const resources = [
		"cloudforest/cover.png",
		"cloudforest/large.png",
		"cloudforest/thumb.png",
		"cloudforest/deck.js",
		"cloudforest/field.svg",
		"cloudforest/outline.svg",
		"cloudforest/stand.svg",
		"cloudforest/paper.svg",
	];
	const read = prepareGraph({
		...Object.fromEntries(resources.map((resource) => [resource, "file"])),
		[page]: [
			'<img srcset="thumb.png 1x, large.png 2x">',
			'<img srcset="data:image/png;base64,abc 1x">',
			'<svg><use xlink:href="outline.svg#mark"/><image xlink:href="field.svg"/></svg>',
			'<video poster="cover.png"></video>',
			'<div data-board-views="deck.js" style="background:url(stand.svg)"></div>',
			"<style>.panel {background:url(paper.svg)}</style>",
		].join("\n"),
	});
	const result = read(page);
	assert.deepEqual(
		[...result.sizes.keys()].sort(calculateTextOrder),
		[page, ...resources]
			.map((resource) => join(dist, resource))
			.sort(calculateTextOrder),
	);
	assert.deepEqual(result.missing, []);
});

it("uses the delivered part index and runtime portrait assets of the matching browser entry", () => {
	const page = "cloudforest/index.html";
	const references = {
		"cloudforest/parts/parts.js": "declare",
		"cloudforest/parts/parts.json":
			'{"parts":[{"name":"table","file":"table.delivered.js"}]}',
		"cloudforest/parts/table.delivered.js": "payload",
		"cloudforest/page.1234567890abcdef.js": "entry",
		"shared/animals/owl.svg": "portrait",
	};
	const read = prepareGraph(
		{
			...references,
			[page]:
				'<script src="page.1234567890abcdef.js"></script><div data-part-list="parts/parts.js" data-part="table"></div>',
			"cloudforest/parts/table.js": "unaddressed payload",
		},
		{
			scripts: { out: "cloudforest/page.js" },
			parts: { out: "cloudforest/parts", files: [{ name: "table" }] },
			dist: { files: ["shared/animals/owl.svg", "shared/unused.svg"] },
		},
	);
	const result = read(page);
	assert.deepEqual(
		[...result.sizes.keys()].sort(calculateTextOrder),
		[page, ...Object.keys(references)]
			.map((resource) => join(dist, resource))
			.sort(calculateTextOrder),
	);
	assert.deepEqual(result.missing, []);
});
it("also lists pages whose built loader parts reference a changed runtime image", () => {
	const quiz = gzipSync(
		JSON.stringify({ services: { one: { iconSrc: "quiz-icon.svg" } } }),
	).toString("base64");
	const search = {
		areas: [{ cards: [{ html: '<img src="search-icon.svg">' }] }],
	};
	const entries = {
		"cloudballoon/index.html":
			'<html data-product="cloudballoon"><p>Quiz</p></html>',
		"cloudballoon/parts/questions.js":
			'window.CTales.parts.register("questions",' + JSON.stringify(quiz) + ");",
		"cloudballoon/quiz-icon.svg": "<svg/>",
		"cloudsoup/area/index.html":
			'<div data-base="../parts/" data-part="search-index" data-home="../index.html"></div>',
		"cloudsoup/parts/search-index.js":
			'window.CTales.parts.register("search-index",' +
			JSON.stringify(search) +
			");",
		"cloudsoup/search-icon.svg": "<svg/>",
		"cloudsoup/terms.html": "<p>Terms</p>",
	};
	const pages = [
		{
			page: "cloudballoon/index.html",
			product: "cloudballoon",
			name: "questions",
		},
		{
			page: "cloudsoup/area/index.html",
			product: "cloudsoup",
			name: "search-index",
		},
		{
			page: "cloudsoup/terms.html",
			product: "cloudsoup",
			name: "search-index",
		},
	].map(({ page, product, name }) => ({
		page,
		graph: prepareGraph(entries, {
			parts: { out: product + "/parts", files: [{ name }] },
		})(page),
	}));
	assert.deepEqual(
		consumedPages(pages, [
			"cloudballoon/quiz-icon.svg",
			"cloudsoup/search-icon.svg",
		]),
		["cloudballoon/index.html", "cloudsoup/area/index.html"],
	);
});

it("selects both published pages that consume a changed deferred image", () => {
	const consumers = [
		"cloudsoup/areas/storage/index.html",
		"cloudsoup/services/object-storage/index.html",
	];
	const other = "cloudsoup/terms/index.html";
	const image = "cloudsoup/icons/storage.svg";
	const read = prepareGraph({
		[consumers[0]]:
			'<img loading="lazy" src="../../icons/storage.svg?size=small" alt="">',
		[consumers[1]]:
			'<img loading="lazy" src="/cloudsoup/icons/storage.svg" alt="">',
		[other]: '<img loading="lazy" src="../icons/terms.svg" alt="">',
		[image]: "<svg/>",
		"cloudsoup/icons/terms.svg": "<svg/>",
	});
	const pages = [...consumers, other].map((page) => ({
		page,
		graph: read(page),
	}));
	assert.deepEqual(consumedPages(pages, [image]), consumers);
});

it("sound resource JSON retains its observation beside inert prose", () => {
	const page = "cloudballoon/index.html";
	const sound = "cloudballoon/sound.js";
	const linked = "cloudballoon/linked.js";
	for (const { note, attributes } of listInlineNoteInputs()) {
		const read = prepareGraph({
			[page]:
				note +
				'<script id="snd-data"' +
				attributes +
				'>{"products":[{"script":"sound.js"}]}</script>',
			[sound]: "void 0;",
			[linked]: "",
		});
		const graph = read(page);
		assert.deepEqual(
			[...graph.sizes.keys()].sort(calculateTextOrder),
			[page, sound, ...(attributes.includes(" src=") ? [linked] : [])]
				.map((name) => join(dist, name))
				.sort(calculateTextOrder),
		);
		assert.deepEqual(graph.missing, []);
	}
});
