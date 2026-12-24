import assert from "node:assert/strict";
import { it } from "node:test";
import { symlinkSync } from "node:fs";
import { join } from "node:path";
import {
	builtFiles,
	openBuildReference,
	productFiles,
	referenceBuildRoot,
	referenceSourceFile,
	requireBuiltHtml,
	sitesIn,
} from "../../../../shared/build-comparison/build-reference.mjs";
import { sitesOf } from "../../../../shared/testing/roots.mjs";
import {
	buildCheckFixtureTree,
	stopFixtureTrees,
} from "../../../../shared/testing/fixtures/check-tree.mjs";

const NO_BUILT_HTML_IN_PREPARED_PATTERN = /No built HTML in \/prepared/;

it("opens a prepared folder directly and passes a named revision to the revision reader", () => {
	const revision = { root: "/archived-build", close: () => undefined };
	const calls = [];
	const effects = {
		hasPath: (path) => path === "/prepared",
		openRevision: (...args) => {
			calls.push(args);
			return revision;
		},
	};
	const folder = openBuildReference("/prepared", "/checkout", effects);
	assert.equal(folder.root, "/prepared");
	assert.equal(folder.close(), undefined);
	assert.deepEqual(calls, []);
	assert.equal(openBuildReference("earlier", "/checkout", effects), revision);
	assert.deepEqual(calls, [["earlier", "/checkout"]]);
});

it("selects an older site build only when it holds that site's output", () => {
	const folders = new Set(["/prepared/src/apps/example/dist/example"]);
	const hasPath = (path) => folders.has(path);
	assert.equal(
		referenceBuildRoot("/prepared", "example", hasPath),
		"/prepared/src/apps/example/dist",
	);
	assert.equal(
		referenceBuildRoot("/prepared", "other", hasPath),
		"/prepared/dist",
	);
});

it("requires a built HTML file even if the prepared directory lists other files", () => {
	assert.throws(
		() => requireBuiltHtml("/prepared", ["styles.css", "html.js"]),
		NO_BUILT_HTML_IN_PREPARED_PATTERN,
	);
	assert.doesNotThrow(() =>
		requireBuiltHtml("/prepared", ["styles.css", "guide/index.html"]),
	);
});

it("compares the product's pages and its referenced shared assets without sibling-only files", (t) => {
	t.after(stopFixtureTrees);
	const root = buildCheckFixtureTree({
		"dist/nimbus/index.html": '<img src="../shared/nimbus.svg">',
		"dist/nimbus/about.html": '<link rel="stylesheet" href="screen.css">',
		"dist/nimbus/screen.css": "p { color: red }",
		"dist/cirrus/index.html": '<img src="../shared/cirrus.svg">',
		"dist/shared/nimbus.svg": "<svg/>",
		"dist/shared/cirrus.svg": "<svg/>",
		"dist/shared/LICENSE": "Licence",
	});
	assert.deepEqual(productFiles(root, "nimbus", {}), {
		dist: join(root, "dist"),
		files: [
			"nimbus/about.html",
			"nimbus/index.html",
			"nimbus/screen.css",
			"shared/LICENSE",
			"shared/nimbus.svg",
		],
	});
});

it("discovers old separate build folders only for historical comparisons", (t) => {
	t.after(stopFixtureTrees);
	const root = buildCheckFixtureTree({
		"src/current/page-registry.mjs": "export default {};",
		"src/apps/earlier/pages.json": {},
		"src/apps/earlier/dist/earlier/index.html": "<p>Earlier page</p>",
		"src/apps/unbuilt/pages.json": {},
		"dist/current/index.html": "<p>Today</p>",
	});
	assert.deepEqual(sitesIn(root), ["current"]);
	assert.deepEqual(sitesIn(root, true), ["current", "earlier"]);
	assert.equal(
		referenceSourceFile(root, "earlier", "page-registry.mjs"),
		join(root, "src/apps/earlier/pages.json"),
	);
	assert.equal(
		referenceSourceFile(root, "current", "page-registry.mjs"),
		join(root, "src/current/page-registry.mjs"),
	);
	const retired = join(root, "src/apps/earlier/dist");
	assert.deepEqual(productFiles(root, "earlier", { historical: true }), {
		dist: retired,
		files: ["earlier/index.html"],
	});
});

it("refuses a build entry that is not a regular file", (t) => {
	t.after(stopFixtureTrees);
	const root = buildCheckFixtureTree({
		"dist/nimbus/index.html": "<p>Current</p>",
	});
	const folder = join(root, "dist/nimbus");
	const link = join(folder, "copy.html");
	symlinkSync("index.html", link);
	assert.throws(() => builtFiles(folder), {
		message: `Expected a regular build file at ${link}`,
	});
});

it("names an unbuilt product omitted from a historical comparison", (t) => {
	t.after(stopFixtureTrees);
	const root = buildCheckFixtureTree({
		"src/demo/page-registry.mjs": "export default {};",
		"src/recent/page-registry.mjs": "export default {};",
	});
	const earlier = buildCheckFixtureTree({
		"dist/demo/index.html": "<p>Earlier</p>",
	});
	const output = [];
	t.mock.method(process.stdout, "write", (text) => {
		output.push(text);
		return true;
	});
	assert.deepEqual(sitesOf("all", [`--root=${root}`, `--against=${earlier}`]), [
		"demo",
	]);
	assert.deepEqual(output, [`== recent: not built in ${earlier}, left out\n`]);
});
