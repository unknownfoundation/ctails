// Soup's main graph is independent of the on-demand loader.
import { REPOSITORY_LAYOUT } from "../../../scripts/shared/config/repository-layout.mjs";
import { readSiteBuild } from "../../../src/shared/build/places.mjs";
import assert from "node:assert/strict";
import { it } from "node:test";
import { ROOT } from "../../../scripts/shared/testing/roots.mjs";
import { listBrowserModulePaths } from "../../../scripts/shared/browser-bundles/list-browser-modules.mjs";
import * as referencePage from "../../../src/cloudsoup/adapters/reference-page.mjs";

const manifest = readSiteBuild(
	"cloudsoup",
	undefined,
	REPOSITORY_LAYOUT.distributionFolder,
);

it("Soup has one acyclic browser entry with no joined part list", () => {
	assert.equal(typeof manifest.scripts.entry, "string");
	assert.equal(manifest.scripts.parts, undefined);
	const paths = listBrowserModulePaths(ROOT, manifest.scripts.entry);
	assert.ok(paths.includes("src/cloudsoup/adapters/reference-page.mjs"));
	assert.ok(paths.includes("src/cloudsoup/features/search/search-manager.mjs"));
	assert.ok(paths.every((path) => path.endsWith(".mjs")));
});

it("Soup ships the search loader separately from its main entry", () => {
	assert.equal(typeof manifest.scripts.entry, "string");
	const main = listBrowserModulePaths(ROOT, manifest.scripts.entry);
	assert.ok(manifest.dist.files.includes("shared/features/loader.js"));
	assert.ok(!main.includes("src/shared/parts/write-parts-loader.mjs"));
	const loader = listBrowserModulePaths(
		ROOT,
		"src/shared/parts/write-parts-loader.mjs",
	);
	assert.ok(loader.includes("src/shared/parts/write-parts-loader.mjs"));
});

it("the reference page exports the document and each search and services button by its full role", () => {
	for (const name of [
		"pageDocument",
		"servicesButton",
		"openSearchButton",
		"closeSearchButton",
		"clearSearchButton",
	]) {
		assert.ok(Object.hasOwn(referencePage, name), name);
	}
});
