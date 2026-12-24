// Acceptance must refuse a broken standalone distribution before it starts any test child.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
	cpSync,
	mkdirSync,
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
} from "../../../scripts/shared/testing/fixtures/check-tree.mjs";

const site = new URL("../../../", import.meta.url);
const app = "src/cloudsunset";
const page = "cloudsunset/index.html";
const font =
	"shared/fonts/atkinson-hyperlegible/atkinson-hyperlegible-normal-3.woff2";
const fixtureTest =
	"import { it } from 'node:test'; it('freshness child ran', () => {});";

function acceptanceFixture() {
	const root = buildCheckFixtureTree({
		[app + "/page-registry.json"]: { pages: { [page]: {} } },
		[app + "/build/config.mjs"]: {
			styles: { out: "cloudsunset/cloudsunset.css" },
			parts: {
				out: "cloudsunset/parts",
				files: [{ name: "retirements", source: app + "/retirements.json" }],
			},
		},
		[app + "/retirements.json"]: [],
		["dist/" + page]:
			'<link rel="stylesheet" href="cloudsunset.css"><title>Cloud Sunset</title>',
		["dist/cloudsunset/cloudsunset.css"]:
			'@import "../shared/fonts/fonts.css";',
		["dist/shared/fonts/fonts.css"]:
			'@font-face { src: url("./atkinson-hyperlegible/atkinson-hyperlegible-normal-3.woff2"); }',
		["dist/" + font]: "held font bytes",
		["dist/cloudsunset/parts/retirements.js"]:
			'window.CTales.parts.register("retirements",[]);',
		["dist/cloudsunset/parts/parts.js"]: "",
		["dist/cloudsunset/parts/parts.json"]: {
			parts: [{ file: "retirements.js" }],
		},
		"tests/unit/cloudsunset/probe.test.mjs": fixtureTest,
		"tests/unit/shared/probe.test.mjs": fixtureTest,
		"scripts/check/all/all.mjs": "console.log('all: 1 checks run, 0 failed');",
	});
	for (const path of [
		"src/shared/build/review-addresses.mjs",
		"tests/runners/accept.mjs",
		"tests/runners/build-freshness.mjs",
		"scripts/shared/delivery/build-page-resource-graph.mjs",
		"scripts/shared/repository/report-run.mjs",
		"tests/runners/suites.mjs",
		"tests/runners/browser-inventory.json",
		"scripts/shared/delivery/write-parts.mjs",
		"scripts/shared/node/require-node-version.mjs",
		"src/shared/build/html.mjs",
		"scripts/shared/delivery/first-load-weight.mjs",
		"scripts/shared/delivery/script-addresses.mjs",
	]) {
		mkdirSync(dirname(join(root, path)), { recursive: true });
		cpSync(new URL(path, site), join(root, path));
	}
	// These imports plan browser visits. The probe must finish before it needs any visit.
	mkdirSync(join(root, "tests/e2e"), { recursive: true });
	for (const path of ["tests/e2e/addresses", "tests/e2e/lib"]) {
		symlinkSync(fileURLToPath(new URL(path, site)), join(root, path), "dir");
	}
	const earlier = new Date("2000-01-01T00:00:00Z");
	const later = new Date("2000-01-02T00:00:00Z");
	writeSourceFiles(root, { timestamp: earlier });
	for (const path of [
		app + "/page-registry.json",
		app + "/build/config.mjs",
		app + "/retirements.json",
		"scripts/shared/delivery/write-parts.mjs",
		"scripts/shared/node/require-node-version.mjs",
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
}

function accept(root) {
	const env = { ...process.env };
	delete env.NODE_TEST_CONTEXT;
	return spawnSync(
		process.execPath,
		["tests/runners/accept.mjs", "cloudsunset", "--skip-browser"],
		{ cwd: root, encoding: "utf8", env },
	);
}

describe("acceptance build freshness", () => {
	after(stopFixtureTrees);

	it("refuses built pages older than a changed footer version", () => {
		const root = acceptanceFixture();
		const manifest = join(root, "package.json");
		writeFileSync(manifest, '{"version":"1.0.0"}');
		utimesSync(manifest, new Date("2000-01-01"), new Date("2000-01-01"));
		const current = accept(root);
		assert.equal(current.status, 0, current.stdout + current.stderr);
		writeFileSync(manifest, '{"version":"1.0.1"}');
		const stale = accept(root);
		assert.equal(stale.status, 3, stale.stdout + stale.stderr);
		assert.match(stale.stderr, /stale build/);
	});

	it("keeps Sunset fresh when only an unrelated Forest simulation tool changes", () => {
		const root = acceptanceFixture();
		const current = accept(root);
		assert.equal(current.status, 0, current.stdout + current.stderr);
		mkdirSync(join(root, "tests/runners/forest-simulator"));
		writeFileSync(
			join(root, "tests/runners/forest-simulator/forest-run-player.mjs"),
			"export const simulation = 2;",
		);
		const unrelated = accept(root);
		assert.equal(unrelated.status, 0, unrelated.stdout + unrelated.stderr);
	});

	it("refuses a current build after only the repository source reader changes", () => {
		const root = acceptanceFixture();
		const before = accept(root);
		assert.equal(before.status, 0, before.stdout + before.stderr);

		const reader = join(root, "src/shared/build/source-files.mjs");
		const newer = new Date("2000-01-03T00:00:00Z");
		utimesSync(reader, newer, newer);
		const after = accept(root);
		assert.equal(after.status, 3, after.stdout + after.stderr);
		assert.match(after.stderr, /^cloudsunset: stale build\./);
		assert.equal(after.stdout, "");
	});

	it("N016 refuses a missing declared part in an otherwise current build", () => {
		const root = acceptanceFixture();
		unlinkSync(join(root, "dist/cloudsunset/parts/retirements.js"));
		const result = accept(root);
		assert.equal(result.status, 3, result.stdout + result.stderr);
		assert.match(result.stderr, /^cloudsunset: missing build\./);
		assert.equal(result.stdout, "");
	});

	it("R07 names the missing consumed font before any child and accepts the intact build", () => {
		const root = acceptanceFixture();
		const intact = accept(root);
		assert.equal(intact.status, 0, intact.stdout + intact.stderr);
		assert.match(
			intact.stdout,
			/cloudsunset: unit 1\/1, shared 1\/1, checks 1 run 0 failed, addresses skipped, look skipped: ACCEPTED WITHOUT BROWSER$/m,
		);

		unlinkSync(join(root, "dist", font));
		const result = accept(root);
		assert.equal(result.status, 3, result.stdout + result.stderr);
		assert.ok(
			result.stderr.includes("missing build resource " + font),
			result.stderr,
		);
		assert.equal(result.stdout, "");
	});
});
