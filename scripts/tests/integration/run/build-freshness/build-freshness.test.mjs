// Acceptance must refuse a broken standalone distribution before it starts any test child.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
	cpSync,
	mkdirSync,
	readFileSync,
	symlinkSync,
	unlinkSync,
	utimesSync,
	writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { after, describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import {
	writeSourceFiles,
	buildCheckFixtureTree,
	stopFixtureTrees,
} from "../../../../shared/testing/fixtures/check-tree.mjs";

const SUNSET_ACCEPTANCE_WITHOUT_BROWSER_PATTERN =
	/cloudsunset: unit 1\/1, shared 1\/1, checks 1 run 0 failed, browser skipped: ACCEPTED WITHOUT BROWSER$/m;

const LEADING_CLOUDSUNSET_MISSING_BUILD_PATTERN =
	/^cloudsunset: missing build\./;

const site = new URL("../../../../../", import.meta.url);

const app = "src/cloudsunset";

const page = "cloudsunset/index.html";

const font =
	"shared/fonts/atkinson-hyperlegible/atkinson-hyperlegible-normal-3.woff2";

const fixtureTest =
	"import { it } from 'node:test'; it('freshness child ran', () => {});";

const acceptanceFixture = () => {
	const root = buildCheckFixtureTree({
		"package.json": {
			version: "1.0.0",
			scripts: { build: "node scripts/build/fixture-build.mjs" },
		},
		"scripts/build/fixture-build.mjs": `import { readFileSync, writeFileSync } from 'node:fs';
if (process.env.SITE_STATE_ADDRESSES_ENABLED !== '1') throw Error('review mode required');
writeFileSync('built-version', JSON.parse(readFileSync('package.json', 'utf8')).version);
console.log('site: 4 products, 1 shared files, 5 files total');`,
		[`${app}/page-registry.json`]: { pages: { [page]: {} } },
		[`${app}/build/config.mjs`]: {
			styles: { out: "cloudsunset/cloudsunset.css" },
			parts: {
				out: "cloudsunset/parts",
				files: [{ name: "retirements", source: `${app}/retirements.json` }],
			},
		},
		[`${app}/retirements.json`]: [],
		[`dist/${page}`]:
			'<link rel="stylesheet" href="cloudsunset.css"><title>Cloud Sunset</title>',
		"dist/cloudsunset/cloudsunset.css": '@import "../shared/fonts/fonts.css";',
		"dist/shared/fonts/fonts.css":
			'@font-face { src: url("./atkinson-hyperlegible/atkinson-hyperlegible-normal-3.woff2"); }',
		[`dist/${font}`]: "held font bytes",
		"dist/cloudsunset/parts/retirements.js":
			'window.CTales.parts.register("retirements",[]);',
		"dist/cloudsunset/parts/parts.js": "",
		"dist/cloudsunset/parts/parts.json": {
			parts: [{ file: "retirements.js" }],
		},
		"tests/unit/cloudsunset/probe.test.mjs": fixtureTest,
		"tests/unit/shared/probe.test.mjs": fixtureTest,
		"scripts/check/all.mjs": "console.log('all: 1 checks run, 0 failed');",
	});
	for (const path of [
		"src/shared/build/review-addresses.mjs",
		"scripts/run/site-acceptance.mjs",
		"scripts/run/gates/settings.mjs",
		"scripts/shared/config/forest-matrix-coverage.mjs",
		"scripts/run/build-freshness.mjs",
		"scripts/shared/delivery/build-page-resource-graph.mjs",
		"scripts/shared/repository/report-run.mjs",
		"scripts/run/site-test-suites.mjs",
		"scripts/shared/delivery/write-parts.mjs",
		"scripts/shared/require-node-version.mjs",
		"src/shared/locales/about.mjs",
		"src/shared/build/html.mjs",
		"scripts/shared/delivery/first-load-weight.mjs",
		"scripts/shared/delivery/script-addresses.mjs",
	]) {
		mkdirSync(dirname(join(root, path)), { recursive: true });
		cpSync(new URL(path, site), join(root, path));
	}
	// These imports plan browser visits. The probe must finish before it needs any visit.
	symlinkSync(
		fileURLToPath(new URL("tests/browser", site)),
		join(root, "tests/browser"),
		"dir",
	);
	const earlier = new Date("2000-01-01T00:00:00Z");
	const later = new Date("2000-01-02T00:00:00Z");
	writeSourceFiles(root, { timestamp: earlier });
	for (const path of [
		`${app}/page-registry.json`,
		`${app}/build/config.mjs`,
		`${app}/retirements.json`,
		"scripts/shared/delivery/write-parts.mjs",
		"scripts/shared/require-node-version.mjs",
		"src/shared/locales/about.mjs",
		"src/shared/build/review-addresses.mjs",
		"src/shared/build/html.mjs",
		"scripts/shared/delivery/first-load-weight.mjs",
	]) {
		utimesSync(join(root, path), earlier, earlier);
	}
	for (const path of [
		page,
		font,
		"cloudsunset/cloudsunset.css",
		"shared/fonts/fonts.css",
		"cloudsunset/parts/retirements.js",
		"cloudsunset/parts/parts.js",
		"cloudsunset/parts/parts.json",
	]) {
		utimesSync(join(root, "dist", path), later, later);
	}
	return root;
};

const accept = (root) => {
	const { NODE_TEST_CONTEXT: _nodeTestContext, ...env } = {
		...process.env,
		npm_config_offline: "true",
		npm_config_update_notifier: "false",
	};
	return spawnSync(
		process.execPath,
		["scripts/run/site-acceptance.mjs", "cloudsunset", "--skip-browser"],
		{ cwd: root, encoding: "utf8", env },
	);
};

describe("acceptance build freshness", () => {
	after(stopFixtureTrees);

	it("builds the footer version from the current input before acceptance", () => {
		const root = acceptanceFixture();
		const manifest = join(root, "package.json");
		const current = accept(root);
		assert.equal(current.status, 0, current.stdout + current.stderr);
		assert.equal(readFileSync(join(root, "built-version"), "utf8"), "1.0.0");
		const packageRecord = JSON.parse(readFileSync(manifest, "utf8"));
		writeFileSync(
			manifest,
			JSON.stringify({ ...packageRecord, version: "1.0.1" }),
		);
		const updated = accept(root);
		assert.equal(updated.status, 0, updated.stdout + updated.stderr);
		assert.equal(readFileSync(join(root, "built-version"), "utf8"), "1.0.1");
	});

	it("keeps Sunset fresh when only an unrelated Forest simulation tool changes", () => {
		const root = acceptanceFixture();
		const current = accept(root);
		assert.equal(current.status, 0, current.stdout + current.stderr);
		mkdirSync(join(root, "scripts/report/played-games"), {
			recursive: true,
		});
		writeFileSync(
			join(root, "scripts/report/played-games/game-player.mjs"),
			"export const simulation = 2;",
		);
		const unrelated = accept(root);
		assert.equal(unrelated.status, 0, unrelated.stdout + unrelated.stderr);
	});

	it("accepts unchanged source bytes even when their timestamp changes", () => {
		const root = acceptanceFixture();
		const before = accept(root);
		assert.equal(before.status, 0, before.stdout + before.stderr);
		const reader = join(root, "src/shared/build/source-files.mjs");
		const newer = new Date("2000-01-03T00:00:00Z");
		utimesSync(reader, newer, newer);
		const rebuilt = accept(root);
		assert.equal(rebuilt.status, 0, rebuilt.stdout + rebuilt.stderr);
	});

	it("refuses a missing declared part in an otherwise current build", () => {
		const root = acceptanceFixture();
		unlinkSync(join(root, "dist/cloudsunset/parts/retirements.js"));
		const result = accept(root);
		assert.equal(result.status, 3, result.stdout + result.stderr);
		assert.match(result.stderr, LEADING_CLOUDSUNSET_MISSING_BUILD_PATTERN);
		assert.equal(result.stdout, "");
	});

	it("names the missing consumed font before any child and accepts the intact build", () => {
		const root = acceptanceFixture();
		const intact = accept(root);
		assert.equal(intact.status, 0, intact.stdout + intact.stderr);
		assert.match(intact.stdout, SUNSET_ACCEPTANCE_WITHOUT_BROWSER_PATTERN);

		unlinkSync(join(root, "dist", font));
		const result = accept(root);
		assert.equal(result.status, 3, result.stdout + result.stderr);
		assert.ok(
			result.stderr.includes(`missing build resource ${font}`),
			result.stderr,
		);
		assert.equal(result.stdout, "");
	});
});
