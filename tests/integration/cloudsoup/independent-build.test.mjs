// The public build starts from an empty dist with only Soup and the shared build resources available.
import { buildTestScratch } from "../../../scripts/shared/testing/test-scratch.mjs";
import { PAGE_RESOURCES } from "../../../scripts/shared/delivery/page-resources.mjs";
import { FAMILY_ASSET_PATHS } from "../../../scripts/shared/config/asset-paths.mjs";
import assert from "node:assert/strict";
import { readdirSync, readFileSync, rmSync } from "node:fs";
import { join, relative } from "node:path";
import { it } from "node:test";
import { productFiles } from "../../../scripts/shared/build-comparison/build-reference.mjs";
import { ROOT } from "../../../scripts/shared/testing/roots.mjs";
import {
	buildIsolatedSite,
	copyIsolatedSiteInputs,
} from "../../support/shared/isolated-site-build.mjs";

it("builds every shipped file from the isolated Soup inputs", (t) => {
	const scratch = buildTestScratch("soup-build-");
	t.after(() => rmSync(scratch, { recursive: true, force: true }));
	copyIsolatedSiteInputs(scratch, "cloudsoup", ["supplements", "area.mjs"]);
	assert.deepEqual(readdirSync(scratch).sort(), [
		"LICENSE",
		"LICENSE-CONTENT",
		"data",
		"package.json",
		"scripts",
		"src",
	]);
	buildIsolatedSite(scratch, "cloudsoup");
	const files = (folder) =>
		readdirSync(folder, { recursive: true, withFileTypes: true })
			.filter((entry) => entry.isFile())
			.map((entry) =>
				relative(folder, join(entry.parentPath ?? entry.path, entry.name)),
			)
			.sort();
	const shipped = join(ROOT, "dist");
	const built = join(scratch, "dist");
	const paths = files(built);
	assert.ok(paths.length > 0);
	assert.deepEqual(
		paths,
		productFiles(ROOT, "cloudsoup", {
			resources: PAGE_RESOURCES,
			assets: FAMILY_ASSET_PATHS,
		}).files,
	);
	for (const path of paths)
		assert.ok(
			readFileSync(join(built, path)).equals(readFileSync(join(shipped, path))),
			path,
		);
});
