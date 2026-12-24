// Use repeated dependencies and a font to distinguish the resource budget from a raw byte sum.
import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { join } from "node:path";
import { runWeight } from "../../../../check/weight/weight.mjs";
import { findScriptAddress } from "../../../../shared/delivery/script-addresses.mjs";
import { buildCheckValues } from "../../../../shared/testing/fixtures/check-values.mjs";
import { buildSettingsReader } from "../../../../shared/testing/fixtures/build-settings-reader.mjs";

const inspectWeight = (files, { args = [] } = {}) => {
	const context = buildCheckValues(files, args[0]);
	const result = runWeight(context, {
		readSettings: buildSettingsReader(context),
		readBudgetPolicy: (root) =>
			files[
				context.resolveRelativePath(
					join(root, "scripts/shared/config/weight-budgets.mjs"),
				)
			],
		readAddress: (path) =>
			findScriptAddress(path, (folder) =>
				context.readEntries(folder).map((entry) => entry.name),
			),
		fileSize: (file) =>
			context.sources.exists(file)
				? Buffer.byteLength(context.readFileText(file))
				: undefined,
	});
	return { ...result, last: result.lines.at(-1) };
};

const reason = "Sunset keeps service icons available as the page scrolls.";
const budgets = {
	default: 512000,
	sites: { cloudsunset: { bytes: 946000, reason } },
};

const BUDGET_PATH = "scripts/shared/config/weight-budgets.mjs";

it("reports the missing local resource and the held build manifest independently", () => {
	const root = {
		[BUDGET_PATH]: budgets,
		"src/nimbus/page-registry.mjs": { pages: { "nimbus/index.html": {} } },
		"dist/nimbus/index.html": '<img src="local.svg">',
	};
	const result = inspectWeight(root);
	assert.equal(result.code, 1);
	assert.deepEqual(result.lines.slice(1), [
		"weight: dist/nimbus/index.html: missing local resource dist/nimbus/local.svg",
		"weight: src/nimbus/build/config.mjs: missing held site build manifest",
		"weight: 1 built pages read, 0 held loader parts read, 2 findings",
	]);
});

// biome-ignore lint/complexity/noExcessiveLinesPerFunction: The suite callback registers named cases; each case keeps the function length limit.
describe("weight check", () => {
	for (const product of ["cloudballoon", "cloudsunset"]) {
		it(`weighs each declared loader part on disk independently of its page and siblings for ${product}`, () => {
			const productSourceFolder = "src/" + product;
			const dist = "dist/" + product;
			const storage = dist + "/parts/storage.js";
			const limit = budgets.sites[product]?.bytes ?? budgets.default;
			const files = {
				"scripts/shared/config/weight-budgets.mjs": budgets,
				[productSourceFolder + "/build/config.mjs"]: {
					parts: {
						out: product + "/parts",
						files: [{ name: "storage" }, { name: "compute" }],
					},
				},
				[dist + "/index.html"]: "x".repeat(limit),
				[dist + "/parts/compute.js"]: "x".repeat(budgets.default),
			};

			const missing = inspectWeight(files);
			assert.equal(missing.code, 1);
			assert.deepEqual(missing.lines.slice(-2), [
				"weight: missing loader part " + storage,
				"weight: 1 built pages read, 1 held loader parts read, 1 finding",
			]);
			const run = (size) =>
				inspectWeight({ ...files, [storage]: "x".repeat(size) });
			const oversize = run(512001);
			assert.equal(oversize.code, 1);
			assert.deepEqual(oversize.lines.slice(-2), [
				`weight: ${storage}: 512001 bytes, over the budget of 512000 a part`,
				"weight: 1 built pages read, 2 held loader parts read, 1 finding",
			]);
			const exact = run(512000);
			assert.equal(exact.code, 0);
			assert.equal(
				exact.last,
				"weight: 1 built pages read, 2 held loader parts read, 0 findings",
			);
		});
	}
	it("weighs pages from every discovered product and accepts the exact limit", () => {
		const html = '<link rel="stylesheet" href="a.css"><img src="x.svg">';
		const css = '@import "b.css"; @font-face{src:url(type.woff2)}';
		const nested = "a{background:url(x.svg)}";
		const files = {
			"scripts/shared/config/weight-budgets.mjs": budgets,
			"dist/cloudsoup/index.html": html,
			"dist/cloudsoup/a.css": css,
			"dist/cloudsoup/b.css": nested,
			"dist/cloudsoup/type.woff2": "x".repeat(512001),
			"dist/forest/index.html": "x".repeat(512000),
		};
		const room = 512000 - html.length - css.length - nested.length;

		for (const [extra, expected] of [
			[1, 1],
			[0, 0],
		]) {
			const run = inspectWeight({
				...files,
				"dist/cloudsoup/x.svg": "x".repeat(room + extra),
			});
			assert.equal(run.code, expected, run.stderr);
			if (extra)
				assert.ok(
					run.lines.some((line) =>
						line.includes(
							"512001 bytes without the fonts, over the budget of 512000",
						),
					),
				);
			assert.ok(
				run.lines.some(
					(line) => line.includes("forest") && line.includes("512000"),
				),
			);
		}
	});

	it("accepts Sunset at its limit and prints the budget reason when it exceeds the limit by one byte", () => {
		for (const [bytes, findings] of [
			[946000, 0],
			[946001, 1],
		]) {
			const root = {
				"scripts/shared/config/weight-budgets.mjs": budgets,
				"dist/cloudsunset/index.html": "x".repeat(bytes),
			};
			const run = inspectWeight(root);
			assert.equal(run.code, findings, run.lines.join("\n"));
			assert.equal(
				run.last,
				`weight: 1 built pages read, 0 held loader parts read, ${findings} ${findings ? "finding" : "findings"}`,
			);
			if (findings)
				assert.ok(
					run.lines.some(
						(line) =>
							line.includes(
								"946001 bytes without the fonts, over the budget of 946000",
							) && line.includes(reason),
					),
				);
		}
	});

	it("excludes a deferred image from first-load bytes and counts it when loaded eagerly", () => {
		for (const [loading, findings] of [
			["lazy", 0],
			["eager", 1],
		]) {
			const html = `<img src="picture.svg" loading="${loading}">`;
			const run = inspectWeight({
				"scripts/shared/config/weight-budgets.mjs": budgets,
				"dist/cloudsoup/index.html": html,
				"dist/cloudsoup/picture.svg": "x".repeat(budgets.default),
			});
			assert.equal(run.code, findings, run.lines.join("\n"));
			assert.match(
				run.last,
				new RegExp(findings ? "1 finding$" : "0 findings$"),
			);
		}
	});

	const quizPage = "dist/cloudballoon/index.html";
	const pageWeightAtLimit = "x".repeat(budgets.default);
	const quizFiles = {
		"scripts/shared/config/weight-budgets.mjs": budgets,
		"src/cloudballoon/build/config.mjs": {
			parts: {
				out: "cloudballoon/parts",
				files: [{ name: "storage" }, { name: "compute" }],
			},
		},
		"dist/cloudballoon/parts/storage.js": pageWeightAtLimit,
		"dist/cloudballoon/parts/compute.js": pageWeightAtLimit,
	};

	it("charges an extra eager byte to the page and keeps both deferred parts in scope", () => {
		const readPageWeight = (html) =>
			inspectWeight({ ...quizFiles, [quizPage]: html });
		const lawful = readPageWeight(pageWeightAtLimit);

		assert.equal(lawful.code, 0, lawful.stderr);
		assert.equal(
			lawful.last,
			"weight: 1 built pages read, 2 held loader parts read, 0 findings",
		);

		const planted = readPageWeight(pageWeightAtLimit + " ");

		assert.equal(planted.code, 1, planted.stderr);
		assert.deepEqual(planted.lines, [
			`weight: cloudballoon: 1 pages, largest 512001 bytes, ${quizPage}`,
			`weight: ${quizPage}: its first load is 512001 bytes without the fonts, over the budget of 512000`,
			"weight: 1 built pages read, 2 held loader parts read, 1 finding",
		]);
	});

	for (const part of ["storage", "compute"]) {
		it(`weighs the ${part} loader part at its own byte limit`, () => {
			const path = `dist/cloudballoon/parts/${part}.js`;
			const readContentWeight = (content) =>
				inspectWeight({
					...quizFiles,
					[quizPage]: pageWeightAtLimit,
					[path]: content,
				});
			const planted = readContentWeight(pageWeightAtLimit + " ");

			assert.equal(planted.code, 1, planted.stderr || planted.lines.join("\n"));
			assert.deepEqual(planted.lines, [
				`weight: cloudballoon: 1 pages, largest 512000 bytes, ${quizPage}`,
				`weight: ${path}: 512001 bytes, over the budget of 512000 a part`,
				"weight: 1 built pages read, 2 held loader parts read, 1 finding",
			]);

			const lawful = readContentWeight(pageWeightAtLimit);

			assert.equal(lawful.code, 0, lawful.stderr);
			assert.equal(
				lawful.last,
				"weight: 1 built pages read, 2 held loader parts read, 0 findings",
			);
		});
	}

	it("fails closed when the root contains no discoverable product", () => {
		const root = {
			"scripts/shared/config/weight-budgets.mjs": budgets,
			"dist/shared/index.html": "Small",
		};
		const result = inspectWeight(root);

		assert.equal(result.code, 1, result.stderr);
		assert.ok(result.lines.includes("weight: no products discovered"));
		assert.equal(
			result.last,
			"weight: 0 built pages read, 0 held loader parts read, 2 findings",
		);
	});

	it("reports the largest page and the selected product’s first-load allowance", () => {
		const sunsetOutputFolder = "dist/cloudsunset/";
		const root = {
			"scripts/shared/config/weight-budgets.mjs": budgets,
			[sunsetOutputFolder + "a.html"]: "Small",
			[sunsetOutputFolder + "b.html"]: "Longest page",
			[sunsetOutputFolder + "c.html"]: "Shorter",
		};
		const result = inspectWeight(root);

		assert.equal(result.code, 0, result.stderr);
		assert.deepEqual(result.lines, [
			`weight: cloudsunset: 3 pages, largest 12 bytes, ${sunsetOutputFolder}b.html`,
			`weight: cloudsunset: first-load budget 946000 bytes. ${reason}`,
			"weight: 3 built pages read, 0 held loader parts read, 0 findings",
		]);
	});

	const buildTreeWithoutSunset = () => ({
		"src/cloudsunset/.keep": "",
		"scripts/shared/config/weight-budgets.mjs": budgets,
		"dist/cloudsoup/index.html": "Small",
	});

	for (const [scopeName, scope] of [
		["the full scope", []],
		["the matching scope", ["cloudsunset"]],
	]) {
		it(`names a discovered product with no built pages in ${scopeName}`, () => {
			const result = inspectWeight(buildTreeWithoutSunset(), {
				args: scope,
			});

			assert.equal(result.code, 1, result.stderr);
			assert.ok(result.lines.includes("weight: cloudsunset: no built pages"));
		});
	}

	it("refuses a focused product the root cannot discover", () => {
		const root = {
			"scripts/shared/config/weight-budgets.mjs": budgets,
			"dist/cloudsoup/index.html": "Small",
		};
		const result = inspectWeight(root, { args: ["cloudsunset"] });

		assert.equal(result.code, 1, result.lines.join("\n"));
		assert.ok(result.lines.includes("weight: cloudsunset: unknown site"));
	});
});
