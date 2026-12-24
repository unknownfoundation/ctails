// Copy the standalone build inputs into a temporary site.
import { buildTestScratch } from "../test-scratch.mjs";
import { listProductsByName } from "../../../../src/shared/build/places.mjs";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, rmSync } from "node:fs";
import { basename, join } from "node:path";
import { ROOT, copySourceTree } from "../roots.mjs";

const PRODUCTS = listProductsByName();

const shouldCopy = (path) => basename(path) !== "dist";

export { PRODUCTS };

// Allow time for a complete deck build while bounding a hung archive command.
const SITE_RUN_LIMIT_MS = 120_000;

export const buildSiteArchive = (testContext) => {
	const base = buildTestScratch("site-archive-");

	testContext.after(() => rmSync(base, { recursive: true, force: true }));

	const root = join(base, "site");

	for (const name of [
		"scripts",
		"package.json",
		"LICENSE",
		"LICENSE-CONTENT",
	]) {
		cpSync(join(ROOT, name), join(root, name), {
			recursive: true,
			verbatimSymlinks: true,
			filter: shouldCopy,
		});
	}
	copySourceTree(root, ["src", "data"]);

	return root;
};

export const runSite = (root, path, ...args) => {
	return spawnSync(process.execPath, [join(root, path), ...args], {
		cwd: root,
		encoding: "utf8",
		timeout: SITE_RUN_LIMIT_MS,
	});
};

export const buildArchive = (root, product) => {
	const result = runSite(root, "scripts/build/product/product.mjs", product);

	assert.equal(result.status, 0, result.stdout + result.stderr);

	return join(root, "dist", product);
};
