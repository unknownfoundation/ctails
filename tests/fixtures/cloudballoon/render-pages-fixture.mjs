// The built Balloon quiz pages and the review fixtures that the page rendering tests share.
import assert from "node:assert/strict";
import { cpSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { after, before } from "node:test";
import { fileURLToPath } from "node:url";
import { buildProductPageBundle } from "../../../scripts/shared/browser-bundles/build-product-page-bundle.mjs";
import { BUNDLE_SETTINGS } from "../../../scripts/shared/config/bundles.mjs";
import { REPOSITORY_LAYOUT } from "../../../scripts/shared/config/repository-layout.mjs";
import {
	findScriptAddress,
	readLogicalScriptAddress,
} from "../../../scripts/shared/delivery/script-addresses.mjs";
import { runSite } from "../../../scripts/shared/testing/fixtures/site-archive.mjs";
import {
	copyFixtureFiles,
	copySourceTree,
} from "../../../scripts/shared/testing/roots.mjs";
import { buildTestScratch } from "../../../scripts/shared/testing/test-scratch.mjs";
import { listMarkupNodes, parseHtml } from "../../../src/shared/build/html.mjs";
import {
	readSiteBuild,
	SITE_REGISTRY_PATH,
} from "../../../src/shared/build/places.mjs";
import { buildReviewEnvironment } from "../../../src/shared/build/review-addresses.mjs";
import { buildSourceFileReader } from "../../../src/shared/build/source-files.mjs";
import {
	readSourceRecord,
	renderSourceRecord,
} from "../../../src/shared/build/source-record.mjs";
import { openQuizPage } from "../../support/cloudballoon/startup-page.mjs";

const root = fileURLToPath(new URL("../../../", import.meta.url));

export const site = "cloudballoon";

export const app = join("src", site);

export const scratch = buildTestScratch("balloon-pages-");

export const read = (path) => readFileSync(path, "utf8");

export const built = (name) =>
	read(findScriptAddress(join(root, "dist/cloudballoon", name)));

const { scripts: mainScript } = readSiteBuild(
	site,
	root,
	REPOSITORY_LAYOUT.distributionFolder,
);

const bundle = buildProductPageBundle(root, site, {
	script: mainScript,
	buildOptions: {
		environment: buildReviewEnvironment(process.env, { reviewAddresses: true }),
		bundle: BUNDLE_SETTINGS,
		options: {
			minify: false,
		},
	},
}).text;

export const build = () => {
	return runSite(scratch, "scripts/build/product/product.mjs", site);
};

export const plant = (t, file, edit) => {
	const path = buildSourceFileReader(scratch).resolvePhysicalFile(file);
	const original = read(path);
	const value = readSourceRecord(original);
	edit(value);
	writeFileSync(
		path,
		path.endsWith(".mjs") ? renderSourceRecord(value) : JSON.stringify(value),
	);
	t.after(() => writeFileSync(path, original));
};

export const openBuiltQuiz = (search, readBuilt = built, seed = 0) => {
	const html = readBuilt("index.html");
	const nodes = [...listMarkupNodes(parseHtml(html))];
	const script = nodes.find(
		(node) =>
			node.name === "script" &&
			node.attributes.src &&
			readLogicalScriptAddress(node.attributes.src).endsWith("balloon.js"),
	);
	assert.ok(script, "the page loads its quiz bundle");
	assert.ok(
		readBuilt(script.attributes.src).length,
		"the page loads a built script",
	);

	return openQuizPage({
		search,
		html,
		bundle,
		seed,
		loadPart: (name) => readBuilt(`parts/${name}`),
	});
};

export const registerRenderPagesFixture = () => {
	before(() => {
		cpSync(join(root, "scripts"), join(scratch, "scripts"), {
			recursive: true,
			verbatimSymlinks: true,
			filter: (source) => !source.endsWith("/dist"),
		});
		copyFixtureFiles(scratch, [
			"package.json",
			"LICENSE",
			"LICENSE-CONTENT",
			SITE_REGISTRY_PATH,
			"src/cloudforest/build/config.mjs",
			"src/cloudforest/consts/resource-addresses.mjs",
			"src/cloudforest/consts/game-vocabulary.mjs",
			"src/cloudsoup/build/config.mjs",
			"src/cloudsoup/consts/record-kinds.mjs",
			"src/cloudsunset/build/config.mjs",
			"src/cloudsunset/consts/register-vocabulary.mjs",
		]);
		copySourceTree(scratch, [app, "src/shared", join("data", site)]);
	});
	after(() => rmSync(scratch, { recursive: true, force: true }));
};
