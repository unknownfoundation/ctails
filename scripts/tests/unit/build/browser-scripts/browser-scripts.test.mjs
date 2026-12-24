import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { it } from "node:test";
import { runInNewContext } from "node:vm";
import { runBrowserBuild } from "../../../../build/browser-scripts/browser-scripts.mjs";
import {
	buildCheckFixtureTree,
	stopFixtureTrees,
} from "../../../../shared/testing/fixtures/check-tree.mjs";
import { writeFixtureSiteRegistry } from "../../../../shared/testing/site-registry.mjs";

const NO_MATCHING_EXPORT_QUADRUPLE_PATTERN = /No matching export.*quadruple/s;
const BROWSER_ENTRY_PATH_REFUSAL_PATTERN =
	/demo: scripts\.entry must be a relative path to an \.mjs module under the source folder/;

const product = "demo";
const entry = "src/demo/page.mjs";
const feature = "src/demo/feature.mjs";
const output = "demo/app.js";
const PRIMARY_REGISTRY = "src/demo/page-registry.mjs";

const prepareBrowserValues = (
	t,
	{ pageRegistry = PRIMARY_REGISTRY, scripts = { entry, out: output } } = {},
) => {
	t.after(stopFixtureTrees);
	const root = buildCheckFixtureTree({
		"src/shared/config/keyboard.mjs": {
			keys: [{ keys: ["Escape"], action: "close", label: "Close" }],
		},
		"src/demo/config/keyboard.mjs": {
			keys: [{ keys: ["f"], action: "find", page: "demo/index.html" }],
		},
		[pageRegistry]:
			"export default { pages: { 'demo/index.html': { params: { z: 'Last', a: 'First' } } }, states: [] };",
		"src/demo/build/config.mjs": { scripts },
		[entry]:
			'import { quadruple } from "./feature.mjs"; export function startPage({familyBindings,productBindings,params,reviewQuery}) { out.settings = {familyBindings,productBindings,params}; out.value = quadruple(3); out.review = reviewQuery.has(params.a); }',
		[feature]: "export function quadruple(n) { return n * 4; }",
	});
	writeFixtureSiteRegistry(root);
	if (pageRegistry !== PRIMARY_REGISTRY) {
		const registry = join(root, "src/sites.mjs");
		writeFileSync(
			registry,
			readFileSync(registry, "utf8").replace(
				"src/demo/page-registry.json",
				pageRegistry,
			),
		);
	}
	const path = join(root, "dist", output);
	const build = (environment = {}) =>
		runBrowserBuild(product, { root, environment });
	const execute = (search) => {
		const observed = {};
		runInNewContext(readFileSync(path, "utf8"), {
			out: observed,
			URLSearchParams,
			location: { search },
		});
		return observed;
	};
	return { root, build, execute, path };
};

it("bundles two modules and starts a classic script with only the declared controls and parameters", (t) => {
	const values = prepareBrowserValues(t);
	for (const mode of ["", "1"]) {
		const report = values.build({ SITE_REVIEW_ADDRESSES: mode });
		assert.deepEqual(report, {
			code: 0,
			line: "js demo: 2 modules → dist/demo/app.js, 0 faults",
		});
		const observed = values.execute("?a=1");
		assert.equal(observed.value, 12);
		assert.equal(observed.review, mode === "1");
		assert.equal(
			JSON.stringify(observed.settings),
			JSON.stringify({
				familyBindings: [{ keys: ["Escape"], action: "close" }],
				productBindings: [{ keys: ["f"], action: "find" }],
				params: { a: "a", z: "z" },
			}),
		);
	}
});

it("follows a relocated page manifest declared in the site registry", (t) => {
	const values = prepareBrowserValues(t, {
		pageRegistry: "src/demo/delivered-pages.mjs",
	});
	const result = values.build();
	assert.equal(result.code, 0, result.line);
	assert.equal(
		JSON.stringify(values.execute("").settings.params),
		'{"a":"a","z":"z"}',
	);
});

it("a failed rebuild keeps the previous browser bundle byte for byte", (t) => {
	const values = prepareBrowserValues(t);
	const successful = values.build();
	assert.equal(successful.code, 0, successful.line);
	const before = readFileSync(values.path);
	assert.ok(before.length > 0);

	writeFileSync(
		join(values.root, feature),
		"export function other() { return 4; }",
	);
	const failed = values.build();
	assert.equal(failed.code, 1, failed.line);
	assert.match(failed.line, NO_MATCHING_EXPORT_QUADRUPLE_PATTERN);
	assert.deepEqual(readFileSync(values.path), before);
});

it("rejects a retired classic part list through the real manifest reader", (t) => {
	const values = prepareBrowserValues(t, {
		scripts: { out: output, parts: [entry] },
	});
	assert.throws(() => values.build(), BROWSER_ENTRY_PATH_REFUSAL_PATTERN);
	assert.throws(() => readFileSync(values.path), { code: "ENOENT" });
});

it("refuses a site without scripts and names a missing entry in supplied script settings", () => {
	const test = (manifest) =>
		runBrowserBuild(product, {
			readManifest: () => manifest,
			readGraph: () => assert.fail("read modules without an entry"),
			publish: () => assert.fail("published without an entry"),
		});
	assert.deepEqual(test({}), {
		code: 2,
		line: "usage: node scripts/build/browser-scripts/browser-scripts.mjs <site> (a site with a browser entry)",
	});
	assert.deepEqual(test({ scripts: { out: output } }), {
		code: 1,
		line: "js: missing module entry",
	});
});
