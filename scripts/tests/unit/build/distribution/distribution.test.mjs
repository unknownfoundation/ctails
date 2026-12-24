import assert from "node:assert/strict";
import { it } from "node:test";
import { runInNewContext } from "node:vm";
import { PART_DELIVERY } from "../../../../shared/config/part-delivery.mjs";
import { DELIVERY_SUPPORT } from "../../../../shared/config/delivery-support.mjs";
import { buildScriptAddress } from "../../../../shared/delivery/script-addresses.mjs";
import { distributionValues } from "./fixtures/distribution-values.mjs";
import { calculateTextOrder } from "../../../../shared/repository/calculate-text-order.mjs";

const PART_PATTERN = /part/;

const INVALID_DEFERRED_ASSET_LIST_PATTERN =
	/dist\/demo\/deferred\.json: expected a list of deferred asset paths$/;

const INVALID_LOADER_PARTS_PATTERN =
	/dist\/other\/parts\/parts\.json: invalid loader part entries$/;

const ENOENT_DIST_DEMO_PATTERN = /ENOENT.*dist\/demo/;

const UNPRUNED_DISTRIBUTION_SUMMARY_PATTERN =
	/1 page, 4 files, 0 pruned, 0 faults/;

const PRUNED_DISTRIBUTION_SUMMARY_PATTERN =
	/1 page, 3 files, 1 pruned, 0 faults/;

const EISDIR_PATTERN = /EISDIR/;

const TRAILING_1_PART_PRUNED_0_FAULTS_PATTERN = /1 part, 1 pruned, 0 faults$/;

const DATA_PART_LIST_PATTERN = /data-part-list="([^"]+)"/;

const HASHED_PART_LOADER_PATH_PATTERN = /^parts\/parts\.[a-f\d]{16}\.js$/;

const WINDOW_CTALES_PARTS_DECLARE_PATTERN = /window\.CTales\.parts\.declare/;

const page = "dist/demo/index.html";

const title = "<title>Demo</title>";

const image = "<svg></svg>";

it("follows relative stylesheet imports and keeps page suffixes on hashed scripts", () => {
	const entry = 'globalThis.loader = "local";';
	const board = 'globalThis.views = "local";';
	const html =
		'<html data-loader="loader.js?step=1#ready" data-board-views="board-views.js">' +
		'<link rel="stylesheet" href="screen.css"><img src="https://example.test/remote.svg?one#mark"></html>';
	const css =
		'@import "nested.css"; p { background: url(../shared/art.svg?size=64#mark) }';
	const nested =
		"p { background: url(data:image/svg+xml,text); mask: url(https://example.test/icon.svg) }";
	const values = distributionValues({
		[page]: html,
		"src/demo/screen.css": css,
		"src/demo/nested.css": nested,
		"src/shared/art.svg": image,
		"dist/demo/loader.js": entry,
		"dist/demo/board-views.js": board,
	});
	let result;
	assert.doesNotThrow(() => {
		result = values.run();
	});
	assert.equal(result?.code, 0);
	const loaderAddress = buildScriptAddress("loader.js", entry);
	const boardAddress = buildScriptAddress("board-views.js", board);
	assert.equal(
		values.read(page),
		html
			.replace("loader.js", loaderAddress)
			.replace("board-views.js", boardAddress),
	);
	assert.equal(values.read(`dist/demo/${loaderAddress}`), entry);
	assert.equal(values.read(`dist/demo/${boardAddress}`), board);
	assert.equal(values.read("dist/demo/screen.css"), css);
	assert.equal(values.read("dist/demo/nested.css"), nested);
	assert.equal(values.read("dist/shared/art.svg"), image);
	assert.deepEqual(values.problems, []);
});

it("names an invalid deferred asset list before publishing from it", () => {
	const values = distributionValues(
		{
			[page]: title,
			"dist/demo/deferred.json": '["shared/present.svg",false]',
			"src/shared/present.svg": image,
		},
		{ settings: { dist: { deferredFiles: "deferred.json" } } },
	);
	assert.throws(() => values.run(), INVALID_DEFERRED_ASSET_LIST_PATTERN);
	assert.equal(values.exists("dist/shared/present.svg"), false);
});

it("refuses a sibling part whose manifest points outside its own folder", () => {
	const values = distributionValues(
		{
			[page]: title,
			"dist/other/index.html": title,
			"dist/other/parts/parts.json": '{"parts":[{"file":"../part.js"}]}',
			"dist/shared/hold.svg": image,
		},
		{ siblings: { other: { parts: { out: "other/parts" } } } },
	);
	assert.throws(() => values.run(), INVALID_LOADER_PARTS_PATTERN);
	assert.equal(values.read("dist/shared/hold.svg"), image);
});

it("an existing app without a build reaches the missing distribution error, not usage", () => {
	const values = distributionValues({});
	assert.deepEqual(values.run("unknown"), {
		code: 2,
		line: "usage: node scripts/build/distribution/distribution.mjs <site>",
	});
	assert.throws(() => values.run(), ENOENT_DIST_DEMO_PATTERN);
});

it("prunes an unlinked asset after its source is removed and keeps the bundled stylesheet", () => {
	const styles = "dist/demo/demo.css";
	const source = "src/demo/mark.svg";
	const delivered = "dist/demo/mark.svg";
	const style = '<link rel="stylesheet" href="demo.css">';
	const values = distributionValues({
		[page]: `${style}<img src="mark.svg">`,
		[source]: image,
		[styles]: "p { color: red; }",
	});

	assert.match(values.run().line, UNPRUNED_DISTRIBUTION_SUMMARY_PATTERN);
	assert.equal(values.read(delivered), image);
	values.remove(source);
	values.write(page, style);
	assert.equal(values.read(delivered), image);
	assert.match(values.run().line, PRUNED_DISTRIBUTION_SUMMARY_PATTERN);
	assert.equal(values.exists(delivered), false);
	assert.equal(values.read(styles), "p { color: red; }");
});

it("a per-site build prunes stale shared files and retains sibling dependencies", () => {
	const press = `dist/${DELIVERY_SUPPORT.press.at}`;
	const values = distributionValues(
		{
			[page]: title,
			"dist/other/index.html": '<link rel="stylesheet" href="other.css">',
			"dist/other/other.css": "span { background: url(../shared/used.svg); }",
			"dist/other/deferred.json": '["shared/deferred.svg"]',
			"dist/shared/used.svg": image,
			"dist/shared/declared.svg": image,
			"dist/shared/deferred.svg": image,
			[press]: "Unreferenced press script from an older build",
		},
		{
			siblings: {
				other: {
					dist: {
						files: ["shared/declared.svg"],
						deferredFiles: "deferred.json",
					},
				},
			},
		},
	);

	for (const pruned of [1, 0]) {
		const result = values.run();
		assert.equal(result.code, 0);
		assert.match(result.line, new RegExp(`\\b${pruned} pruned, 0 faults`));
		assert.equal(values.exists(press), false);
		for (const retained of ["used", "declared", "deferred"])
			assert.ok(values.exists(`dist/shared/${retained}.svg`));
	}
});

it("a finished sibling keeps the shared resources used by its part and deferred script", () => {
	const partImage = "shared/part.svg";
	const deferredImage = "shared/deferred-script.svg";
	const part = "deck.js";
	const values = distributionValues(
		{
			[page]: title,
			"dist/other/index.html": "<title>Other</title>",
			[`dist/other/parts/${PART_DELIVERY.jsonIndex}`]: JSON.stringify({
				parts: [{ file: part }],
			}),
			[`dist/other/parts/${part}`]: `window.CTales.parts.register("deck", '<img src="../${partImage}">');`,
			"dist/other/later.js": `window.laterImage = "../${deferredImage}"; window.otherImage = "../shared/./unused.svg";`,
			[`dist/${partImage}`]: image,
			[`dist/${deferredImage}`]: image,
			"dist/shared/unused.svg": image,
		},
		{
			siblings: {
				other: {
					parts: { out: "other/parts" },
					dist: { deferredFiles: "deferred.json", files: ["other/later.js"] },
				},
			},
		},
	);

	assert.equal(values.exists("dist/other/deferred.json"), false);
	assert.equal(values.run().code, 0);
	for (const retained of [partImage, deferredImage])
		assert.ok(values.exists(`dist/${retained}`), retained);
	assert.equal(values.exists("dist/shared/unused.svg"), false);
});

it("an incomplete site build leaves shared files available", () => {
	const held = "dist/shared/held.svg";
	const values = distributionValues({
		[page]: '<img src="missing.svg">',
		[held]: image,
	});

	assert.equal(values.run().code, 1);
	assert.deepEqual(values.problems, ["dist: no source for demo/missing.svg"]);
	assert.equal(values.read(held), image);
});

it("a site build keeps a resource linked only by the family landing", () => {
	const held = "dist/shared/landing.svg";
	const stale = "dist/shared/stale.svg";
	const values = distributionValues({
		[page]: title,
		"dist/index.html": '<img src="shared/landing.svg">',
		[held]: image,
		[stale]: image,
	});

	assert.equal(values.run().code, 0);
	assert.equal(values.read(held), image);
	assert.equal(values.exists(stale), false);
});

it("writes a generated loader before a later copy fails on a directory", () => {
	const { at } = DELIVERY_SUPPORT.loader;
	const rendered = 'window.parts = "ready";';
	const expected = `dist/${buildScriptAddress(at, rendered)}`;
	const values = distributionValues(
		{
			[page]: `<script src="../${at}"></script><img src="image.svg">`,
			"dist/demo/image.svg": image,
			"src/demo/image.svg": image,
		},
		{
			folders: ["dist/demo/image.svg"],
			made: { [at]: () => rendered },
		},
	);

	assert.throws(() => values.run(), EISDIR_PATTERN);
	const window = {};
	runInNewContext(values.read(expected), { window });
	assert.equal(window.parts, "ready");
});

it("ships the copyright and licence notices with a product that bundles fonts", () => {
	const font = "src/shared/assets/fonts/face.woff2";
	const values = distributionValues({
		[page]: '<link rel="stylesheet" href="main.css">',
		"dist/demo/main.css":
			'p { background: url("../shared/fonts/face.woff2"); }',
		[font]: "font bytes",
		"src/shared/assets/fonts/ofl.txt": "Font copyright and licence",
	});

	assert.equal(values.run().code, 0);
	assert.equal(
		values.read("dist/shared/fonts/ofl.txt"),
		"Font copyright and licence",
	);
	assert.equal(
		values.read("dist/shared/LICENSE"),
		"Code copyright and licence",
	);
	assert.equal(
		values.read("dist/shared/LICENSE-CONTENT"),
		"Text copyright and licence",
	);
});

it("a plain distribution writes the page, its image and both licences", () => {
	const html = '<img src="owl.svg" alt="Owl">';
	const values = distributionValues({
		[page]: html,
		"src/demo/owl.svg": image,
	});
	assert.equal(values.run().code, 0);
	assert.deepEqual(values.published(), {
		"demo/index.html": html,
		"demo/owl.svg": image,
		"shared/LICENSE": "Code copyright and licence",
		"shared/LICENSE-CONTENT": "Text copyright and licence",
	});
});

it("leaves the page's part list address untouched when the part is refused", () => {
	const pagePath = "dist/demo/one.html";
	const html = '<html data-part-list=""><body></body></html>';
	const source = "src/demo/alpha.js";
	const fixture = distributionValues(
		{
			[pagePath]: html,
			[source]: "void 0;\n",
		},
		{
			settings: {
				parts: { out: "demo/parts", files: [{ name: "alpha", source }] },
			},
		},
	);

	assert.equal(fixture.run().code, 1);
	assert.deepEqual(fixture.problems, [
		"dist: part alpha: its script registers nothing",
	]);
	assert.equal(fixture.read(pagePath), html);
	assert.equal(fixture.exists("dist/demo/parts"), false);
});

it("publishes the accepted part and lists, preserving them during pruning and updating the page", () => {
	const html = '<html data-part-list=""><body></body></html>';
	const source = "src/demo/alpha.js";
	const text = 'window.CTales.parts.register("alpha", { "word": "Example" });';
	const values = distributionValues(
		{
			[page]: html,
			[source]: text,
			"dist/demo/parts/obsolete.js": "void true;",
		},
		{
			settings: {
				parts: { out: "demo/parts", files: [{ name: "alpha", source }] },
			},
		},
	);
	let result;
	assert.doesNotThrow(() => {
		result = values.run();
	});
	assert.equal(result?.code, 0, values.problems.join("\n"));
	assert.match(result.line, TRAILING_1_PART_PRUNED_0_FAULTS_PATTERN);
	const partFile = buildScriptAddress("alpha.js", text);
	const index = JSON.parse(values.read("dist/demo/parts/parts.json"));
	assert.deepEqual(
		index.parts.map(({ name, file }) => [name, file]),
		[["alpha", partFile]],
	);
	const list = DATA_PART_LIST_PATTERN.exec(values.read(page))?.[1];
	assert.match(list, HASHED_PART_LOADER_PATH_PATTERN);
	assert.match(
		values.read(`dist/demo/${list}`),
		WINDOW_CTALES_PARTS_DECLARE_PATTERN,
	);
	assert.equal(values.read(`dist/demo/parts/${partFile}`), text);
	assert.equal(values.exists("dist/demo/parts/obsolete.js"), false);
});

it("a site that names no parts is not weighed, however heavy its pages", () => {
	const fixture = distributionValues(
		{
			"dist/demo/one.html": '<img src="big.png">',
			"src/demo/big.png": "x".repeat(512000),
		},
		{
			buildParts: () =>
				assert.fail("a site with no parts supplies no parts to weigh"),
		},
	);

	const result = fixture.run();
	assert.equal(result.code, 0);
	assert.doesNotMatch(result.line, PART_PATTERN);
});

for (const ignored of [true, false]) {
	it(`accepts another site's built resource only from the source population (${ignored ? "ignored" : "unignored"} app)`, () => {
		const shipped = "dist/other/mark.svg";
		const resource = '<svg xmlns="http://www.w3.org/2000/svg"/>';
		const fixture = distributionValues(
			{
				"dist/demo/one.html": '<img src="../other/mark.svg">',
				[shipped]: resource,
			},
			{ availableProducts: ignored ? ["demo"] : ["demo", "other"] },
		);

		assert.equal(fixture.read(shipped), resource);
		assert.equal(fixture.run().code, ignored ? 1 : 0);
		assert.deepEqual(
			fixture.problems,
			ignored ? ["dist: no source for other/mark.svg"] : [],
		);
		assert.equal(fixture.read(shipped), resource);
	});
}

it("standalone rebuilding keeps consumed bytes and prunes an obsolete part exactly once", () => {
	const imagePath = "demo/owl.svg";
	const owl =
		'<svg xmlns="http://www.w3.org/2000/svg"><title>Owl</title></svg>';
	const fixture = distributionValues({
		"dist/demo/index.html": '<img src="owl.svg" alt="Owl">',
		"dist/demo/parts/retired.js": "unused part",
		[`src/${imagePath}`]: owl,
	});

	for (const pruned of [1, 0]) {
		const result = fixture.run();
		assert.equal(result.code, 0);
		assert.match(
			result.line,
			new RegExp(`1 page, 3 files, ${pruned} pruned, 0 faults`),
		);
		assert.deepEqual(
			Object.keys(fixture.published()).sort(calculateTextOrder),
			[
				"demo/index.html",
				imagePath,
				"shared/LICENSE",
				"shared/LICENSE-CONTENT",
			],
		);
		assert.equal(fixture.read(`dist/${imagePath}`), owl);
	}
});
