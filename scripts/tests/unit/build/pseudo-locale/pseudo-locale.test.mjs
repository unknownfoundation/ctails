import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { it } from "node:test";
import {
	buildPseudoLocaleTree,
	copyPseudoInputs,
} from "../../../../build/pseudo-locale/pseudo-locale.mjs";
import { PSEUDO_BUILD } from "../../../../build/pseudo-locale/settings.mjs";
import { runWeight } from "../../../../check/weight.mjs";
import { buildCheckValues } from "../../../../shared/testing/fixtures/check-values.mjs";
import { buildSettingsReader } from "../../../../shared/testing/fixtures/build-settings-reader.mjs";
import {
	buildCheckFixtureTree,
	stopFixtureTrees,
} from "../../../../shared/testing/fixtures/check-tree.mjs";
import { buildSourceFileReader } from "../../../../../src/shared/build/source-files.mjs";
import { readSourceRecord } from "../../../../../src/shared/build/source-record.mjs";

const PSEUDO_OPEN_MARK_PATTERN = /⟦/;

it("keeps generated site reports out of scratch builds and preserves nested source", () => {
	const root = "/source-values";
	const scratch = "/pseudo-values";
	const sources = {
		[join(root, "reports", "frames", "fixture.html")]: "<p>Captured report</p>",
		[join(root, "scripts", "reports", "example.mjs")]:
			"export const example = true;",
	};
	const written = new Map();
	copyPseudoInputs(
		{
			root,
			scratch,
			sources: { hasDirectory: () => false },
			settings: {
				...PSEUDO_BUILD,
				budgetFile: "scripts/shared/config/weight-budgets.mjs",
			},
			layout: {
				sourceFolder: "src",
				familyFolder: "src/shared",
				dataFolder: "data",
				products: [],
			},
		},
		{
			copy: (source, destination, { filter }) => {
				for (const [file, contents] of Object.entries(sources))
					if (file.startsWith(`${source}/`) && filter(file))
						written.set(destination + file.slice(source.length), contents);
			},
		},
	);

	assert.equal(
		[...written.keys()].some((path) =>
			path.startsWith(join(scratch, "reports")),
		),
		false,
	);
	assert.equal(
		written.get(join(scratch, "scripts", "reports", "example.mjs")),
		"export const example = true;",
	);
});

it("copies authored family, product and data folders while skipping the old budget file", (t) => {
	t.after(stopFixtureTrees);
	const budgetFile = "scripts/shared/config/weight-budgets.mjs";
	const sourceFiles = {
		"src/sites.mjs": "export {};",
		"src/shared/locales/shared.mjs": "export default { title: 'Family' };",
		"src/demo/features/nested/record.mjs": "export const record = true;",
		"src/other/page.mjs": "export {};",
		"data/demo/words.json": '{"word":"Value"}',
		"scripts/named.mjs": "export {};",
		[budgetFile]: "export default 0;",
	};
	const root = buildCheckFixtureTree(sourceFiles);
	const scratch = buildCheckFixtureTree();
	copyPseudoInputs({
		root,
		scratch,
		sources: buildSourceFileReader(root),
		settings: { budgetFile, copiedFiles: ["scripts"] },
		layout: {
			sourceFolder: "src",
			familyFolder: "src/shared",
			dataFolder: "data",
			products: ["demo"],
		},
	});

	for (const siteFile of [
		"src/sites.mjs",
		"src/shared/locales/shared.mjs",
		"src/demo/features/nested/record.mjs",
		"data/demo/words.json",
		"scripts/named.mjs",
	])
		assert.equal(
			readFileSync(join(scratch, siteFile), "utf8"),
			sourceFiles[siteFile],
		);
	assert.equal(existsSync(join(scratch, "src/other")), false);
	assert.equal(existsSync(join(scratch, budgetFile)), false);
});

const scratch = "/pseudo-values";

const root = "/source-values";

const locale = "/locales/words.json";

const product = "demo";

const fixtureLocales = [
	join(scratch, `src/shared${locale}`),
	join(scratch, `src/${product}${locale}`),
];

for (const [problem, inputs, outcome] of [
	["src/demo/locales: no locale files", fixtureLocales.slice(0, 1), null],
	[
		"pseudo build exited 7 after substituting 2 locale files: page.mjs TypeError: invalid source",
		fixtureLocales,
		{
			status: 7,
			stderr:
				"file://" +
				scratch +
				"/page.mjs\n  details follow\nTypeError: invalid source\nstack trace",
		},
	],
	["the build wrote no dist", fixtureLocales, { status: 0 }],
]) {
	it(`reports ${problem} and closes the scratch tree`, () => {
		const closed = [];
		const builds = [];
		assert.throws(
			() =>
				buildPseudoLocaleTree(
					{
						root,
						site: product,
						settings: {
							...PSEUDO_BUILD,
							budgetFile: "scripts/shared/config/weight-budgets.mjs",
						},
					},
					{
						openScratch: () => scratch,
						closeScratch: (path) => closed.push(path),
						readSources: () => ({
							list: (folder) =>
								inputs.filter((path) => path.startsWith(`${folder}/`)),
							readFile: () => '{"heading":"Example"}',
							locate: (path) => path,
							recordRead: () => undefined,
						}),
						readLayout: () => ({
							sourceFolder: "src",
							familyFolder: "src/shared",
						}),
						copyInputs: () => undefined,
						hasPath: () => false,
						writeFile: () => undefined,
						runBuild: (path) => {
							builds.push(path);
							return outcome;
						},
					},
				),
			{ message: problem },
		);
		assert.deepEqual(builds, outcome ? [scratch] : []);
		assert.deepEqual(closed, [scratch]);
	});
}

it("builds pseudo-marked words without relaxing the actual product weight check", () => {
	const site = "cloudsoup";
	const budgetPath = "scripts/shared/config/weight-budgets.mjs";
	const budget = { default: 100, sites: {} };
	const word = "Page ".repeat(60).trim();
	const page = `<h1>${word}</h1>`;
	const part = "window.CTales.parts.register('sample', 'Page');";
	const configPath = "src/cloudsoup/build/config.mjs";
	const siteLocale = "src/cloudsoup/locales/site.json";
	const published = "dist/cloudsoup/index.html";
	const partPath = "dist/cloudsoup/parts/sample.js";
	const sourceFiles = {
		[configPath]: {},
		[published]: page,
		[partPath]: part,
		[siteLocale]: JSON.stringify({ title: word }),
		"src/shared/locales/site.json": '{"name":"Cloud"}',
		[budgetPath]: `export default ${JSON.stringify(budget)};\n`,
	};
	const context = buildCheckValues(sourceFiles, site);
	const check = () =>
		runWeight(context, {
			readSettings: buildSettingsReader(context),
			readBudgetPolicy: () => readSourceRecord(sourceFiles[budgetPath]),
		});
	const real = check();
	assert.equal(real.code, 1, real.lines.join("\n"));
	assert.ok(
		real.lines.some((line) =>
			line.includes(
				`index.html: its first load is ${Buffer.byteLength(page)} bytes without the fonts, over the budget of 100`,
			),
		),
	);

	const staged = new Map();
	const stagedPath = (file) => join(scratch, file);
	const readPaths = [];
	const closes = [];
	const result = buildPseudoLocaleTree(
		{
			root,
			site,
			settings: { ...PSEUDO_BUILD, budgetFile: budgetPath },
			buildSettings: {},
		},
		{
			openScratch: () => scratch,
			closeScratch: (path) => closes.push(path),
			readSources: (folder) =>
				folder === root
					? { recordRead: (file) => readPaths.push(file) }
					: {
							list: (path) =>
								[...staged.keys()].filter((file) =>
									file.startsWith(`${path}/`),
								),
							readFile: (file) => staged.get(file),
							locate: (file) => file,
						},
			readLayout: () => ({ sourceFolder: "src", familyFolder: "src/shared" }),
			copyInputs: () => {
				for (const [file, contents] of Object.entries(sourceFiles))
					if (file !== budgetPath) staged.set(stagedPath(file), contents);
			},
			hasPath: (path) =>
				path === join(root, budgetPath) ||
				path === stagedPath("dist/cloudsoup"),
			writeFile: (path, contents) => staged.set(path, contents),
			runBuild: () => {
				assert.deepEqual(
					readSourceRecord(staged.get(stagedPath(budgetPath))),
					PSEUDO_BUILD.budgets,
				);
				const { title } = JSON.parse(staged.get(stagedPath(siteLocale)));
				staged.set(stagedPath(published), `<h1>${title}</h1>`);
				return { status: 0 };
			},
		},
	);

	try {
		assert.equal(result.dist, stagedPath("dist"));
		const html = staged.get(stagedPath(published));
		assert.match(html, PSEUDO_OPEN_MARK_PATTERN);
		assert.ok(Buffer.byteLength(html) > budget.default);
		assert.equal(staged.get(stagedPath(partPath)), part);
		assert.ok(readPaths.includes(configPath));
	} finally {
		result.close();
	}
	assert.deepEqual(closes, [scratch]);
	assert.deepEqual(readSourceRecord(sourceFiles[budgetPath]), budget);
	assert.equal(check().code, 1);
});

it("preserves valid Forest name suggestions while marking ordinary locale words", (t) => {
	t.after(stopFixtureTrees);
	const names = "src/cloudforest/locales/names.mjs";
	const words = "src/cloudforest/locales/site.mjs";
	const entries = Array.from({ length: 20 }, (_, index) => ({
		name: `Example A${String.fromCharCode(65 + index)}`,
	}));
	const staged = buildCheckFixtureTree({
		[names]: { entries },
		"src/cloudforest/locales/names.schema.json": {
			items: { properties: { name: {} } },
		},
		[words]: { heading: "Set the table" },
		"src/shared/locales/site.mjs": { title: "Family" },
	});
	const original = readFileSync(join(staged, names), "utf8");
	const result = buildPseudoLocaleTree(
		{
			root: staged,
			site: "cloudforest",
			settings: {
				...PSEUDO_BUILD,
				budgetFile: "scripts/shared/config/weight-budgets.mjs",
			},
			buildSettings: {},
		},
		{
			openScratch: () => staged,
			closeScratch: () => undefined,
			readLayout: () => ({ sourceFolder: "src", familyFolder: "src/shared" }),
			copyInputs: () => undefined,
			hasPath: (path) => path === join(staged, "dist/cloudforest"),
			runBuild: () => {
				assert.equal(readFileSync(join(staged, names), "utf8"), original);
				const kept = readSourceRecord(original).entries.map(({ name }) => name);
				assert.equal(new Set(kept).size, 20);
				assert.ok(
					kept.every(
						(name) => [...name].length <= 14 && name.split(" ").length <= 2,
					),
				);
				assert.match(
					readFileSync(join(staged, words), "utf8"),
					PSEUDO_OPEN_MARK_PATTERN,
				);
				return { status: 0 };
			},
		},
	);
	result.close();
});
