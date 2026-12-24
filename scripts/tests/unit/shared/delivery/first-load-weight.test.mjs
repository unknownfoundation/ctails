import assert from "node:assert/strict";
import { join } from "node:path";
import { it } from "node:test";
import { calculateFirstLoadWeight } from "../../../../shared/delivery/first-load-weight.mjs";
import { checkFirstLoadWeights } from "../../../../shared/delivery/write-parts.mjs";
import { distributionValues } from "../../build/distribution/fixtures/distribution-values.mjs";

const DEMO_DISTRIBUTION_SUMMARY_PATTERN =
	/dist demo: 2 pages, \d+ files, 1 part, 0 pruned, 0 faults/;

it("weighs a self-referencing stylesheet once and never reads resources beyond the distribution", () => {
	const dist = "/ready-output";
	const page = join(dist, "index.html");
	const stylesheet = join(dist, "page.css");
	const mark = join(dist, "mark.svg");
	const outside = "/elsewhere.svg";
	const files = new Map([
		[
			page,
			'<link rel="stylesheet" href="page.css?v=1"><img src="mark.svg#icon"><img src="https://example.test/other.svg"><img src="//example.test/out.svg"><img src="../elsewhere.svg">',
		],
		[stylesheet, '@import "page.css"; a {background:url(mark.svg?size=small)}'],
		[mark, "<svg/>"],
		[outside, "unrelated file"],
	]);
	const sizesRead = [];
	const result = calculateFirstLoadWeight(page, {
		dist,
		readText: (file) => files.get(file),
		readFileSize(file) {
			sizesRead.push(file);
			return Buffer.byteLength(files.get(file));
		},
	});
	assert.deepEqual(sizesRead, [page, stylesheet, mark]);
	assert.deepEqual(result.missing, [outside]);
	assert.equal(
		result.bytes,
		Buffer.byteLength(
			files.get(page) + files.get(stylesheet) + files.get(mark),
		),
	);
});

for (const includeFonts of [true, false]) {
	it(`resolves the same encoded image with fonts ${includeFonts ? "included" : "excluded"}`, () => {
		const html =
			'<img src="cloud%20picture.svg"><img src="plain.svg"><link rel="preload" href="face.woff2" as="font">';
		const dist = "/ready-output";
		const page = join(dist, "index.html");
		const font = join(dist, "face.woff2");
		const files = new Map([
			[page, html],
			[join(dist, "cloud picture.svg"), "picture"],
			[join(dist, "plain.svg"), "plain"],
			[font, "font data"],
		]);
		const result = calculateFirstLoadWeight(page, {
			dist,
			includeFonts,
			readText: (path) => files.get(path),
			readFileSize: (path) =>
				files.has(path) ? Buffer.byteLength(files.get(path)) : undefined,
		});

		assert.equal(result.sizes.get(join(dist, "plain.svg")), 5);
		assert.deepEqual(result.missing, []);
		assert.equal(result.sizes.get(join(dist, "cloud picture.svg")), 7);
		assert.equal(result.sizes.has(font), includeFonts);
		assert.equal(
			result.bytes,
			Buffer.byteLength(html) + 12 + (includeFonts ? 9 : 0),
		);
	});
}

const heavy = "x".repeat(512000);

const partSource = "src/demo/alpha.js";

const text = '<link rel="stylesheet" href="shared.css">';

const firstPage = "dist/demo/one.html";

const fixturePage = (head) =>
	`<!doctype html><html><head>${head}</head><body></body></html>`;

const prepareLoad = (resources, files, budget = 512000) =>
	distributionValues(
		{
			[firstPage]: fixturePage(text),
			"dist/demo/two.html": fixturePage(text),
			[partSource]: "window.CTales.parts.register('alpha', { q: [1] });\n",
			"src/demo/shared.css": `@font-face { src: url(${resources}); }`,
			"src/demo/big.png": heavy,
			"src/shared/assets/fonts/face.woff2": heavy,
			"src/shared/assets/fonts/ofl.txt": "Font copyright and licence",
			...files,
		},
		{
			budgets: { default: budget, sites: {} },
			settings: {
				parts: {
					out: "demo/parts",
					files: [{ name: "alpha", source: partSource }],
				},
			},
		},
	);

it("ships lazy images but weighs the same first-load bytes as the inventory", () => {
	const html = fixturePage(`<img loading="lazy" src="big.png">${text}`);
	const font = "../shared/fonts/face.woff2";
	const load = prepareLoad(font, { [firstPage]: html });
	const result = load.run();
	assert.equal(result.code, 0, load.problems.join("\n"));
	assert.equal(load.read("dist/demo/big.png"), heavy);
	const inventory = load.published();
	const dist = join(load.root, "dist");
	const readText = (file) => inventory[file.slice(dist.length + 1)];
	const weight = calculateFirstLoadWeight(join(load.root, firstPage), {
		dist,
		includeLazyImages: false,
		readText,
		readFileSize: (file) => Buffer.byteLength(readText(file)),
	});
	const expected =
		Buffer.byteLength(html) +
		Buffer.byteLength("@font-face { src: url(../shared/fonts/face.woff2); }");

	assert.equal(weight.bytes, expected);
	assert.equal(weight.sizes.size, 2);
	const overweight = prepareLoad(font, { [firstPage]: html }, expected - 1);
	assert.equal(overweight.run().code, 1);
	assert.match(
		overweight.problems.join("\n"),
		new RegExp(`demo/one.html: its first load is ${expected} bytes`),
	);
});

it("each of two pages that share a stylesheet is weighed with the files the stylesheet names", () => {
	const load = prepareLoad("big.png");
	assert.equal(load.run().code, 1);
	for (const name of ["one", "two"])
		assert.match(
			load.problems.join("\n"),
			new RegExp(
				`dist: demo/${name}\\.html: its first load is \\d+ bytes without the fonts`,
			),
		);
});

it("the fonts a shared stylesheet names are not in the weight of either page", () => {
	const load = prepareLoad("../shared/fonts/face.woff2");
	const result = load.run();
	assert.equal(result.code, 0, load.problems.join("\n"));
	assert.match(result.line, DEMO_DISTRIBUTION_SUMMARY_PATTERN);
});

it("holds measured bytes including a stylesheet beside fonts but excluding font files", () => {
	const dist = "/ready-output";
	const html = '<link rel="stylesheet" href="shared/fonts/face.css">';
	const css = "@font-face { src: url(face.woff2); }";
	const paths = new Map([
		[join(dist, "index.html"), html],
		[join(dist, "shared/fonts/face.css"), css],
		[join(dist, "shared/fonts/face.woff2"), "x".repeat(1000)],
	]);
	const { bytes } = calculateFirstLoadWeight(join(dist, "index.html"), {
		dist,
		readText: (path) => paths.get(path),
		readFileSize: (path) =>
			paths.has(path) ? Buffer.byteLength(paths.get(path)) : undefined,
	});
	const expected = Buffer.byteLength(html + css);
	const pages = [{ page: "index.html", bytes }];

	assert.equal(bytes, expected);
	assert.deepEqual(
		checkFirstLoadWeights(pages, "game", { default: expected, sites: {} }),
		[],
	);
	assert.deepEqual(
		checkFirstLoadWeights(pages, "game", { default: expected - 1, sites: {} }),
		[
			`index.html: its first load is ${expected} bytes without the fonts, over the budget of ${expected - 1}`,
		],
	);
});
