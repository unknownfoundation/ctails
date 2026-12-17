// Exercise the family switch through each build and compare the complete public output byte for byte.
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { it } from "node:test";
import { WEB_SEARCH_CONFIG_PATH } from "../../../scripts/check/web-search-links/settings.mjs";
import { builtFiles } from "../../../scripts/shared/testing/build-reference.mjs";
import {
	buildSiteArchive,
	buildArchive,
	PRODUCTS,
	runSite,
} from "../../../scripts/shared/testing/fixtures/site-archive.mjs";
import { buildSourceFileReader } from "../../../src/shared/build/source-files.mjs";

function snapshot(root) {
	return new Map(
		builtFiles(join(root, "dist"))
			.filter((path) => path !== ".ctales-build.json")
			.map((path) => [path, readFileSync(join(root, "dist", path))]),
	);
}

function buildProducts(root) {
	for (const site of PRODUCTS) buildArchive(root, site);
}

it("A14 A22 builds the same bytes twice and removes Search the web from every product when switched off", (t) => {
	const root = buildSiteArchive(t);
	buildProducts(root);
	const first = snapshot(root);
	assert.ok(first.size > 0);

	buildProducts(root);
	const second = snapshot(root);
	assert.deepEqual([...second.keys()], [...first.keys()]);
	for (const [path, bytes] of second)
		assert.ok(bytes.equals(first.get(path)), path + " emitted different bytes");
	t.diagnostic(second.size + " public build files compared byte for byte");

	const config = buildSourceFileReader(root).locate(WEB_SEARCH_CONFIG_PATH);
	const before = readFileSync(config, "utf8");
	const off = before.replace(
		"WEB_SEARCH_ENABLED = true",
		"WEB_SEARCH_ENABLED = false",
	);
	assert.notEqual(off, before, "the family switch starts on");
	writeFileSync(config, off);
	buildProducts(root);
	for (const site of PRODUCTS) {
		for (const check of ["web-search-links", "source-links"]) {
			const run = runSite(root, `scripts/check/${check}/${check}.mjs`, site);
			assert.equal(run.status, 0, run.stdout + run.stderr);
		}
	}
});
