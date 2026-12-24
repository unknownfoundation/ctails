import { renderSourceRecord } from "../../../../../../src/shared/build/source-record.mjs";
import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { dirname, join } from "node:path";
import { gzipSync } from "node:zlib";
import { BALLOON_CATALOGUE } from "../../../../../shared/config/balloon-catalogue.mjs";
import { PART_DELIVERY } from "../../../../../shared/config/part-delivery.mjs";
import {
	buildScriptAddress,
	findScriptAddress,
} from "../../../../../shared/delivery/script-addresses.mjs";
import { renderListScript } from "../../../../../shared/delivery/write-parts.mjs";
import { checkBalloonCatalogue } from "../../../../../shared/records/check-balloon-catalogue.mjs";
import {
	buildCompleteSite,
	buildProductWithOwnership,
} from "../../../../../build/site/build-assembled-site.mjs";
import { DELIVERY } from "../../../../../build/site/settings.mjs";
import { preparePublicationFiles } from "../../../../../shared/testing/fixtures/publication-file-values.mjs";
import { HEAD_START } from "../../../../../../src/shared/build/page-head.mjs";
import { buildInventoryPath } from "../../../../../shared/delivery/read-distribution-inventory.mjs";

export const assemblyRoot = "/assembly-values";

export const products = [
	"cloudsoup",
	"cloudballoon",
	"cloudforest",
	"cloudsunset",
];

export const balloon = "generated/cloudballoon";

export const part = "window.CTales.parts.register('data', 'nested part');";

export const partFile = buildScriptAddress("data.js", part);

export const parts = [
	{
		name: "data",
		file: partFile,
		bytes: Buffer.byteLength(part),
		checksum: createHash("sha256")
			.update(JSON.stringify("nested part"))
			.digest("hex"),
	},
];

export const partIndex = buildScriptAddress(
	"parts.js",
	renderListScript(parts),
);

export const TEST_SETTINGS = {
	delivery: DELIVERY,
	parts: PART_DELIVERY,
	balloonCatalogue: BALLOON_CATALOGUE,
	budgets: { default: 512000, sites: {} },
};

export const renderInlineCatalogue = (areaIds, rows = ["storage"]) =>
	'<script type="application/json" id="catalogue">' +
	JSON.stringify({
		areaIds: gzipSync(JSON.stringify(areaIds)).toString("base64"),
		rows,
	}) +
	"</script>";

export const buildFixturePageSettings = () => ({
	parts: {
		out: "cloudballoon/parts",
		files: [{ name: "data", source: "source.js" }],
	},
});

export const buildSiteFixture = () => {
	const root = assemblyRoot;
	const out = join(root, "dist");
	const inputs = join(root, "generated");
	const scratch = join(root, "scratch");
	const files = preparePublicationFiles();
	const registrations = Object.fromEntries(
		products.map((product) => [
			product,
			{ pageRegistry: `src/${product}/page-registry.json` },
		]),
	);
	const manifests = new Map([["cloudballoon", buildFixturePageSettings()]]);
	const packaged = {};
	for (const product of products) {
		packaged[`generated/${product}/index.html`] = product;
		if (product !== "cloudballoon")
			packaged[`generated/${product}/parts/data.js`] = "nested part";
		packaged[`generated/shared/logos/${product}.svg`] = product;
		packaged[`src/${product}/page-registry.json`] = JSON.stringify({
			pages: {
				[`${product}/index.html`]: {},
				...(product === "cloudforest" && { "cloudforest/deck.html": {} }),
			},
		});
	}
	Object.assign(packaged, {
		"generated/shared/fonts/shared.woff2": "same",
		"generated/cloudforest/deck.html": "deck",
		[`${balloon}/index.html`]: `cloudballoon${renderInlineCatalogue({ storage: ["one", "two"] })}`,
		[`${balloon}/parts/${partFile}`]: part,
		[`${balloon}/parts/parts.json`]: JSON.stringify({ parts }),
		[`${balloon}/parts/${partIndex}`]: renderListScript(parts),
		"src/cloudballoon/config/records/catalogue.mjs": renderSourceRecord({
			areas: ["storage"],
			quizzes: [{ id: "storage" }],
			smallestOfferedQuiz: 2,
		}),
		"data/cloudballoon/areas/storage.json": JSON.stringify({
			questions: [{ id: "one" }, { id: "two" }],
		}),
	});
	for (const [path, bytes] of Object.entries(packaged)) {
		const file = join(root, path);
		files.mkdirSync(dirname(file), { recursive: true });
		files.writeFileSync(file, bytes);
	}
	files.mkdirSync(scratch, { recursive: true });
	const readSources = () => ({
		read: files.readFileSync,
		exists: files.existsSync,
	});
	const checkCatalogue = (sourceRoot, siteSourceFolder, options) =>
		checkBalloonCatalogue(sourceRoot, siteSourceFolder, {
			...options,
			readSources,
			readPage: (page) => files.readFileSync(page, "utf8"),
		});
	const assembly = {
		files,
		readRegistry(requestedRoot) {
			assert.equal(requestedRoot, root);
			return Object.fromEntries([
				["SITES", registrations],
				["SOURCE_FOLDER", "src"],
			]);
		},
		readBuild(product) {
			return { ...registrations[product], ...manifests.get(product) };
		},
		readSources,
		readFeatures: () => ({
			hasFeature: (product, feature) =>
				product === "cloudballoon" && feature === "quizCatalogue",
		}),
		readParts: (_root, declarations) => declarations,
		scratchParent: () => scratch,
		buildProduct: (sourceRoot, product) => {
			assert.equal(sourceRoot, root);
			for (const path of files.readdirSync(inputs, { recursive: true })) {
				const source = join(inputs, path);
				if (
					!(
						files.lstatSync(source).isFile() &&
						(path.startsWith(`${product}/`) || path.startsWith("shared/"))
					)
				)
					continue;
				const target = join(out, path);
				files.mkdirSync(dirname(target), { recursive: true });
				files.copyFileSync(source, target);
			}
		},
		checkCatalogue,
		readAgents: () => ["FirstBot", "SecondBot"],
		renderLanding: () =>
			"<html>\n" +
			HEAD_START +
			"<title>Cloud</title></head><body></body></html>",
	};
	return {
		...files,
		root,
		out,
		inputs,
		registrations,
		manifests,
		assembly,
		build: (settings = TEST_SETTINGS, effects = {}) =>
			buildCompleteSite(
				root,
				{},
				{ ...settings, assembly: { ...assembly, ...effects } },
			),
		rebuild: (product, buildProduct) =>
			buildProductWithOwnership(root, product, {
				stages: {},
				delivery: TEST_SETTINGS.delivery,
				assembly: { ...assembly, buildProduct },
			}),
		readBalloonCounts: () =>
			checkCatalogue(root, join(root, "src/cloudballoon"), {
				page: join(root, balloon, "index.html"),
				settings: BALLOON_CATALOGUE,
			}),
		findScriptAddress: (path) =>
			findScriptAddress(path, (folder) =>
				files.existsSync(folder) ? files.readdirSync(folder) : [],
			),
	};
};

export const buildPreviousInventory = () => {
	const fixture = buildSiteFixture();
	fixture.build();
	const record = buildInventoryPath(
		fixture.out,
		TEST_SETTINGS.delivery.inventoryFile,
	);
	return {
		...fixture,
		record,
		hashes: JSON.parse(fixture.readFileSync(record, "utf8")),
	};
};
