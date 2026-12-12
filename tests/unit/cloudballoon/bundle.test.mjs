// The Balloon page builder joins the engine and its family services, as `pages/config.mjs` lists them, into the page script and opens a typed review dialog only in a review build.
// Build the shipped bundle, then request code before minification for the page-logic DOM double and its notice hook.
import { readSiteBuild } from "../../../scripts/build/places.mjs";
import { copyFixtureFiles, ROOT } from "../../lib/roots.mjs";
import { openSourceFiles } from "../../../scripts/repository/source-files.mjs";
import { it } from "node:test";
import assert from "node:assert/strict";
import {
	mkdtempSync,
	readFileSync,
	rmSync,
	symlinkSync,
	writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { spawnSync } from "node:child_process";
import { page as renderPage } from "../../../src/cloudballoon/views/page.mjs";
import { productPageBundle } from "../../../scripts/build/page-script.mjs";
import { browserScriptSourcePaths } from "../../../scripts/build/browser-bundle.mjs";
import { openQuizPage } from "./startup-page.mjs";
import { copySourceFiles, pageSettingsSource } from "../checks/tree.mjs";

it("The page builder takes the engine with the existing Balloon features and admits the review dialog only by opt-in", async (t) => {
	const root = mkdtempSync(join(tmpdir(), "balloon-bundle-"));
	t.after(() => rmSync(root, { recursive: true, force: true }));
	const app = "src/cloudballoon/";
	const manifest = readSiteBuild("cloudballoon");
	// the pool is joined at build time; the page carries what plays a sitting
	const engine = [
		"engine/draw-questions.mjs",
		"engine/answer-clock.mjs",
		"engine/sitting.mjs",
		"adapters/load-areas.mjs",
		"managers/session/evidence.mjs",
	];
	const inputs = browserScriptSourcePaths(ROOT, manifest.scripts);
	for (const name of engine) assert.ok(inputs.includes(app + name), name);
	assert.ok(inputs.includes(app + "adapters/answer-history.mjs"), "answers");
	const builder = "scripts/build/js.mjs";
	copyFixtureFiles(root, [
		builder,
		"scripts/build/review-addresses.mjs",
		"scripts/build/registered-queries.mjs",
		"scripts/build/page-script.mjs",
		"scripts/build/browser-bundle.mjs",
		"scripts/build/bundle-settings.mjs",
		"src/shared/config/keyboard.json",
		app + "config/keyboard.json",
		app + "pages.json",
		app + "pages/config.mjs",
		...inputs,
	]);
	symlinkSync(join(ROOT, "node_modules"), join(root, "node_modules"), "dir");
	writeFileSync(
		openSourceFiles(root).locate(app + "pages/config.mjs"),
		pageSettingsSource(manifest),
	);
	copySourceFiles(root);
	for (const opens of [false, true]) {
		const env = { ...process.env };
		delete env.SITE_REVIEW_ADDRESSES;
		if (opens) env.SITE_REVIEW_ADDRESSES = "1";
		const result = spawnSync(
			process.execPath,
			[join(root, builder), "cloudballoon"],
			{ encoding: "utf8", env },
		);
		assert.equal(result.status, 0, result.stderr);
		assert.ok(readFileSync(join(root, "dist", manifest.scripts.out)).length);
		const bundle = productPageBundle(
			root,
			"cloudballoon",
			manifest.scripts,
			env,
			{ minify: false },
		).text;
		const page = openQuizPage({
			search: "?dialog=about",
			html: renderPage(),
			bundle,
		});
		await page.ready;
		assert.equal(page.select("#d-about").open, opens);
	}
});
