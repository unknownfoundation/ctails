import assert from "node:assert/strict";
import { it } from "node:test";
import {
	listBrowserScriptSourcePaths,
	listBrowserModulePaths,
} from "../../../../shared/browser-bundles/list-browser-modules.mjs";

const MISSING_MODULE_ENTRY_PATTERN = /missing module entry/;

const MAIN_MJS_SRC_SITE_COMMON_PATTERN =
	/main\.mjs → src\/site\/common\.mjs → src\/site\/main\.mjs/;

const COMMON_MJS_EFFECT_AT_IMPORT_PATTERN = /common\.mjs: effect at import/;

const FEATURE_MJS_EFFECT_AT_IMPORT_PATTERN = /feature\.mjs: effect at import/;

const MISSING_SOURCE_FILE_FEATURE_MJS_PATTERN =
	/missing source file: .*feature\.mjs/;

const BROWSER_MODULE_CYCLE_PAGE_MJS_FEATURE_PATTERN =
	/browser module cycle:.*page\.mjs.*feature\.mjs.*page\.mjs/;

const BROWSER_CODE_LIVES_UNDER_SRC_PATTERN = /browser code lives under src\//;

const root = "/module-graph";

const main = "src/site/main.mjs";

const common = "src/site/common.mjs";

const deferred = "src/site/deferred.mjs";

it("lists dependencies before each entry and counts a shared module once", () => {
	const files = {
		[main]: 'import "./common.mjs"; export function startPage() {}',
		[common]: "export const prefix = 'page';",
		[deferred]: 'import "./common.mjs"; export function startPage() {}',
	};
	const source = { sourceFolder: "src", readSource: (file) => files[file] };

	assert.deepEqual(
		listBrowserScriptSourcePaths(
			root,
			{ entry: main, deferred: { entry: deferred } },
			source,
		),
		[common, main, deferred],
	);
});

it("names an import cycle and refuses an effect at import", () => {
	const inspect = (module) =>
		listBrowserModulePaths(root, main, {
			sourceFolder: "src",
			readSource: (file) => (file === main ? 'import "./common.mjs";' : module),
		});

	assert.throws(
		() => inspect('import "./main.mjs";'),
		MAIN_MJS_SRC_SITE_COMMON_PATTERN,
	);
	assert.throws(
		() => inspect("document.title = 'page';"),
		COMMON_MJS_EFFECT_AT_IMPORT_PATTERN,
	);
});

const entry = "src/demo/page.mjs";

const dependency = "src/demo/feature.mjs";

const browserSources = (files) => ({
	sourceFolder: "src",
	readSource: (file) => {
		if (!Object.hasOwn(files, file))
			throw Error(`missing source file: ${file}`);
		return files[file];
	},
});

it("accepts a literal data export and refuses a browser read in that export", () => {
	const readPaths = (record) =>
		listBrowserModulePaths(
			root,
			entry,
			browserSources({
				[entry]: 'import "./feature.mjs";',
				[dependency]: record,
			}),
		);
	assert.deepEqual(readPaths('export default { name: "desktop" };'), [
		dependency,
		entry,
	]);
	assert.throws(
		() => readPaths("export default { name: document.title };"),
		FEATURE_MJS_EFFECT_AT_IMPORT_PATTERN,
	);
});

it("the module entry refuses a missing import", () => {
	const sources = browserSources({
		[entry]:
			'import { count } from "./feature.mjs"; export function startPage() { return count(); }',
	});

	assert.throws(
		() => listBrowserModulePaths(root, entry, sources),
		MISSING_SOURCE_FILE_FEATURE_MJS_PATTERN,
	);
});

it("the module entry refuses a cyclic dependency", () => {
	const sources = browserSources({
		[entry]:
			'import { count } from "./feature.mjs"; export function startPage() { return count(); }',
		[dependency]:
			'import { startPage } from "./page.mjs"; export function count() { return startPage(); }',
	});

	assert.throws(
		() => listBrowserModulePaths(root, entry, sources),
		BROWSER_MODULE_CYCLE_PAGE_MJS_FEATURE_PATTERN,
	);
});

it("the module entry refuses an effect in a top-level initializer", () => {
	const sources = browserSources({
		[entry]:
			'import { target } from "./feature.mjs"; export function startPage() { return target; }',
		[dependency]: 'export const target = document.querySelector("main");',
	});

	assert.throws(
		() => listBrowserModulePaths(root, entry, sources),
		FEATURE_MJS_EFFECT_AT_IMPORT_PATTERN,
	);
});

for (const [position, declaration] of [
	["object binding default", "const { title = document.title } = {};"],
	["array binding default", "const [title = document.title] = [];"],
	[
		"nested binding default",
		"const { details: { title = document.title } = {} } = {};",
	],
	["computed binding key", "const { [document.title]: title } = {};"],
	["tagged template", "const title = readTitle`title`;"],
	["deletion", "const title = delete record.title;"],
	["class static block", "const Title = class { static { throw 1; } };"],
])
	it(`the module entry refuses an effect in a top-level ${position}`, () => {
		const sources = browserSources({
			[entry]: 'import "./feature.mjs"; export function startPage() {}',
			[dependency]: declaration,
		});

		assert.throws(
			() => listBrowserModulePaths(root, entry, sources),
			FEATURE_MJS_EFFECT_AT_IMPORT_PATTERN,
		);
	});

it("the module rule reports the source boundary for a module outside src", () => {
	const sources = browserSources({
		[entry]:
			'import "../../scripts/build/clock-figure.mjs"; export function startPage() {}',
		"scripts/build/clock-figure.mjs": "export const figure = 1;",
	});

	assert.throws(
		() => listBrowserModulePaths(root, entry, sources),
		BROWSER_CODE_LIVES_UNDER_SRC_PATTERN,
	);
});

it("the module entry permits inert binding patterns and deferred defaults", () => {
	const sources = browserSources({
		[entry]:
			'import { readTitle } from "./feature.mjs"; export function startPage() { return readTitle("ready"); }',
		[dependency]:
			'const key = "title"; const { [key]: title = "ready" } = {}; const [nested = title] = []; export function readTitle(value = document.title) { return value || nested; }',
	});

	assert.doesNotThrow(() => listBrowserModulePaths(root, entry, sources));
});

it("script readers see the separate deferred graph without counting a shared module twice", () => {
	const deferredEntry = "src/demo/deferred.mjs";
	const part = "src/demo/deferred-view.mjs";
	const sources = browserSources({
		[entry]:
			'import { count } from "./feature.mjs"; export function startPage() { return count(); }',
		[deferredEntry]:
			'import { count } from "./feature.mjs"; import { view } from "./deferred-view.mjs"; export function startBoardViews() { return view(count()); }',
		[dependency]: "export const count = () => 1;",
		[part]: "export const view = value => String(value);",
	});

	assert.deepEqual(
		listBrowserScriptSourcePaths(
			root,
			{
				entry,
				deferred: { entry: deferredEntry, out: "demo/deferred.js" },
			},
			sources,
		),
		[dependency, entry, part, deferredEntry],
	);
});

it("script readers refuse a joined manifest without a module entry", () => {
	const sources = browserSources({
		[entry]: "export function startPage() {}",
	});

	assert.throws(
		() => listBrowserScriptSourcePaths(root, { parts: [entry] }, sources),
		MISSING_MODULE_ENTRY_PATTERN,
	);
});
