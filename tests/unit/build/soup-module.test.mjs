// Soup's main graph is independent of the on-demand loader.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { it } from "node:test";
import { ROOT } from "../../lib/roots.mjs";
import { browserModulePaths } from "../../../scripts/build/browser-bundle.mjs";
import * as referencePage from "../../../src/cloudsoup/reference-page.mjs";

const manifest = JSON.parse(
	readFileSync(join(ROOT, "src/cloudsoup/build.json"), "utf8"),
);

it("Soup has one acyclic browser entry with no joined part list", () => {
	assert.equal(typeof manifest.scripts.entry, "string");
	assert.equal(manifest.scripts.parts, undefined);
	const paths = browserModulePaths(ROOT, manifest.scripts.entry);
	assert.ok(paths.includes("src/cloudsoup/reference-page.mjs"));
	assert.ok(paths.includes("src/cloudsoup/managers/search/search.mjs"));
	assert.ok(paths.every((path) => path.endsWith(".mjs")));
});

it("Soup ships the search loader separately from its main entry", () => {
	assert.equal(typeof manifest.scripts.entry, "string");
	const main = browserModulePaths(ROOT, manifest.scripts.entry);
	assert.ok(manifest.dist.files.includes("shared/features/loader.js"));
	assert.ok(!main.includes("src/shared/features/loader.mjs"));
	const loader = browserModulePaths(ROOT, "src/shared/features/loader.mjs");
	assert.ok(loader.includes("src/shared/features/loader.mjs"));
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
