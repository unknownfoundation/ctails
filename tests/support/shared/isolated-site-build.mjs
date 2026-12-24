// Copy the inputs of one site's build before the public build so each test can change its own fixture.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, realpathSync } from "node:fs";
import { basename, join } from "node:path";
import {
	copySourceTree,
	ROOT,
} from "../../../scripts/shared/testing/roots.mjs";

const BUILD_INPUTS = [
	"package.json",
	"LICENSE",
	"LICENSE-CONTENT",
	"scripts/build",
	"scripts/shared",
	"scripts/shared/config/weight-budgets.mjs",
	// Loading the site registry also loads each product's settings.
	"src/sites.mjs",
	"src/cloudsoup/build/config.mjs",
	"src/cloudsoup/consts/record-kinds.mjs",
	"src/cloudballoon/build/config.mjs",
	"src/cloudballoon/consts/quiz-vocabulary.mjs",
	"src/cloudforest/build/config.mjs",
	"src/cloudforest/consts/resource-addresses.mjs",
	"src/cloudforest/consts/game-vocabulary.mjs",
	"src/cloudsunset/build/config.mjs",
	"src/cloudsunset/consts/register-vocabulary.mjs",
];

export const copyIsolatedSiteInputs = (
	scratch,
	product,
	excludedNames = [],
) => {
	const include = (file) => !excludedNames.includes(basename(file));
	for (const path of BUILD_INPUTS) {
		cpSync(join(ROOT, path), join(scratch, path), {
			recursive: true,
			verbatimSymlinks: true,
			filter: (file) => basename(file) !== "dist" && include(file),
		});
	}
	copySourceTree(
		scratch,
		[`src/${product}`, "src/shared", `data/${product}`],
		include,
	);
	assert.equal(
		realpathSync(join(scratch, "src/shared/build/schema.mjs")),
		join(realpathSync(scratch), "src/shared/build/schema.mjs"),
	);
};

export const buildIsolatedSite = (scratch, product) => {
	const run = spawnSync(
		process.execPath,
		[join(scratch, "scripts/build/product/product.mjs"), product],
		{ encoding: "utf8" },
	);
	assert.equal(run.status, 0, run.stdout + run.stderr);
	return run;
};
