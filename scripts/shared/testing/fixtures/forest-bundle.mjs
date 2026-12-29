// The Forest opening bundle fixture is shared by the product and bundler integration tests.
import { spawnSync } from "node:child_process";
import { rmSync, symlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { readSiteBuild } from "../../../../src/shared/build/places.mjs";
import { listBrowserModulePaths } from "../../browser-bundles/list-browser-modules.mjs";
import { REPOSITORY_LAYOUT } from "../../config/repository-layout.mjs";
import { copyFixtureFiles, listSourceNames, ROOT } from "../roots.mjs";
import { buildTestScratch } from "../test-scratch.mjs";
import { buildPageSettingsSource, writeSourceFiles } from "./check-tree.mjs";

export const bundleFixture = (t) => {
	const root = buildTestScratch("forest-bundle-");
	t.after(() => rmSync(root, { recursive: true, force: true }));
	const app = "src/cloudforest/";
	const manifest = readSiteBuild(
		"cloudforest",
		undefined,
		REPOSITORY_LAYOUT.distributionFolder,
	);
	const builder = "scripts/build/browser-scripts.mjs";
	const parts = listBrowserModulePaths(ROOT, manifest.scripts.entry);
	copyFixtureFiles(root, [
		builder,
		"scripts/shared/browser-bundles/build-browser-bundle.mjs",
		"scripts/shared/browser-bundles/list-browser-modules.mjs",
		"scripts/shared/config/bundles.mjs",
		"src/shared/build/review-addresses.mjs",
		"src/shared/addresses/read-calendar-day.mjs",
		"src/shared/build/read-registered-queries.mjs",
		"src/shared/is-record.mjs",
		"scripts/shared/browser-bundles/build-product-page-bundle.mjs",
		`${app}build/config.mjs`,
		`${app}page-registry.mjs`,
		...listSourceNames(`${app}build/registries`)
			.filter((name) => name.endsWith("-registry.mjs"))
			.map((name) => `${app}build/registries/${name}`),
		`${app}parameters.mjs`,
		`${app}config/keyboard.mjs`,
		"src/shared/config/keyboard.mjs",
		...parts,
	]);
	writeFileSync(
		join(root, app, "build/config.mjs"),
		buildPageSettingsSource(manifest),
	);
	writeSourceFiles(root);
	symlinkSync(join(ROOT, "node_modules"), join(root, "node_modules"), "dir");
	const build = ({ review = false } = {}) => {
		const env = { ...process.env };
		Reflect.deleteProperty(env, "SITE_STATE_ADDRESSES_ENABLED");
		if (review) env.SITE_STATE_ADDRESSES_ENABLED = "1";
		return spawnSync(process.execPath, [join(root, builder), "cloudforest"], {
			encoding: "utf8",
			env,
		});
	};
	return { root, manifest, parts, build };
};
