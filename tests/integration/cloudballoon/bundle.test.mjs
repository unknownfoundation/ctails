// The browser bundle carries the builder's assembled quiz and registered review settings.
// Build the shipped bundle, then request code before minification for the page-logic DOM double and its notice hook.
import { readBarMarkup } from "../../../src/shared/build/render-bar.mjs";
import { buildFootPresentation } from "../../../src/shared/build/foot.mjs";
import { buildTestScratch } from "../../../scripts/shared/testing/test-scratch.mjs";
import { PAGE_ASSETS } from "../../../scripts/build/render-pages/settings.mjs";
import { REPOSITORY_LAYOUT } from "../../../scripts/shared/config/repository-layout.mjs";
import { BUNDLE_SETTINGS } from "../../../scripts/shared/config/bundles.mjs";
import { readSiteBuild } from "../../../src/shared/build/places.mjs";
import {
	copyFixtureFiles,
	ROOT,
} from "../../../scripts/shared/testing/roots.mjs";
import { buildSourceFileReader } from "../../../src/shared/build/source-files.mjs";
import { it } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { spawnSync } from "node:child_process";
import { readMastheadLogo } from "../../../src/cloudballoon/build/content/drawings.mjs";
import { renderQuizPage as renderPage } from "../../../src/cloudballoon/build/templates/page.mjs";
import { buildProductPageBundle } from "../../../scripts/shared/browser-bundles/build-product-page-bundle.mjs";
import { listBrowserScriptSourcePaths } from "../../../scripts/shared/browser-bundles/list-browser-modules.mjs";
import { openQuizPage } from "../../support/cloudballoon/startup-page.mjs";
import { madePage } from "../../fixtures/cloudballoon/startup-fixture.mjs";
import {
	writeSourceFiles,
	buildPageSettingsSource,
} from "../../../scripts/shared/testing/fixtures/check-tree.mjs";

const LT_ARCHIVE_GT_PRESERVE_PATTERN =
	/&lt;archive&gt; preserve &quot;A &amp; B&quot;/;

it("The page builder takes the engine with the existing Balloon features and admits the review dialog only by opt-in", async (t) => {
	const root = buildTestScratch("balloon-bundle-");
	t.after(() => rmSync(root, { recursive: true, force: true }));
	const app = "src/cloudballoon/";
	const manifest = readSiteBuild(
		"cloudballoon",
		undefined,
		REPOSITORY_LAYOUT.distributionFolder,
	);
	// the pool is joined at build time; the page carries what plays a sitting
	const engine = [
		"features/quiz/engine/draw-questions.mjs",
		"features/quiz/engine/answer-clock.mjs",
		"features/quiz/engine/sitting.mjs",
		"features/quiz/managers/load-areas.mjs",
		"features/quiz/engine/evidence.mjs",
	];
	const inputs = listBrowserScriptSourcePaths(ROOT, manifest.scripts);
	for (const name of engine) assert.ok(inputs.includes(app + name), name);
	assert.ok(inputs.includes(`${app}adapters/answer-history.mjs`), "answers");
	const builder = "scripts/build/browser-scripts.mjs";
	copyFixtureFiles(root, [
		builder,
		"src/shared/build/review-addresses.mjs",
		"src/shared/build/read-registered-queries.mjs",
		"src/shared/is-record.mjs",
		"scripts/shared/browser-bundles/build-product-page-bundle.mjs",
		"scripts/shared/browser-bundles/build-browser-bundle.mjs",
		"scripts/shared/browser-bundles/list-browser-modules.mjs",
		"scripts/shared/config/bundles.mjs",
		"src/shared/config/keyboard.mjs",
		`${app}config/keyboard.mjs`,
		`${app}page-registry.mjs`,
		`${app}parameters.mjs`,
		`${app}build/config.mjs`,
		...inputs,
	]);
	symlinkSync(join(ROOT, "node_modules"), join(root, "node_modules"), "dir");
	writeFileSync(
		buildSourceFileReader(root).locate(`${app}build/config.mjs`),
		buildPageSettingsSource(manifest),
	);
	writeSourceFiles(root);
	for (const opens of [false, true]) {
		const env = { ...process.env };
		Reflect.deleteProperty(env, "SITE_STATE_ADDRESSES_ENABLED");
		if (opens) env.SITE_STATE_ADDRESSES_ENABLED = "1";
		const result = spawnSync(
			process.execPath,
			[join(root, builder), "cloudballoon"],
			{ encoding: "utf8", env },
		);
		assert.equal(result.status, 0, result.stderr);
		assert.ok(readFileSync(join(root, "dist", manifest.scripts.out)).length);
		const bundle = buildProductPageBundle(root, "cloudballoon", {
			script: manifest.scripts,
			buildOptions: {
				environment: env,
				bundle: BUNDLE_SETTINGS,
				options: { minify: false },
			},
		}).text;
		const page = openQuizPage({
			search: "?screen=home&dialog=about",
			html: renderPage(undefined, readMastheadLogo(PAGE_ASSETS.logos), {
				bar: readBarMarkup("cloudballoon", PAGE_ASSETS.bar),
				foot: buildFootPresentation({ templatePath: PAGE_ASSETS.foot }),
			}).replace('data-part-list=""', 'data-part-list="parts/parts.js"'),
			bundle,
		});
		await page.ready;
		assert.equal(page.select("#dialog-about").open, opens);
	}
});

it("the Balloon bundle renders question text with markup characters as text", async () => {
	const ask = 'Can <archive> preserve "A & B"?';
	const page = madePage("?screen=question&area=storage", {
		prepareQuestion: (question) => ({ ...question, ask }),
	});

	await page.ready;

	const stem = page.select(".question.is-current .stem");
	assert.ok(stem.textContent.includes(ask));
	assert.equal(stem.querySelector("archive"), null);
	assert.match(stem.innerHTML, LT_ARCHIVE_GT_PRESERVE_PATTERN);
});
