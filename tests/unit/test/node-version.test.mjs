// A command on the wrong runtime should refuse before starting any work.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { describe, it } from "node:test";

const site = new URL("../../../", import.meta.url);
const OLDER_NODE = "20.20.2";
const stub =
	"data:text/javascript," +
	encodeURIComponent(
		`Object.defineProperty(process.versions, 'node', { value: ${JSON.stringify(OLDER_NODE)} });`,
	);

describe("site command runtime", () => {
	it("N24.01 pins a Node 24 release in the package manifest", () => {
		const manifest = JSON.parse(
			readFileSync(new URL("package.json", site), "utf8"),
		);
		assert.match(manifest.engines.node, /^24\.\d+\.\d+$/);
	});

	for (const args of [
		["scripts/run-gates.mjs", "check", "docs"],
		["scripts/run-gates.mjs", "test", "--unknown"],
		["scripts/test/suites.mjs", "unit", "--unknown"],
		["scripts/test/git.mjs", "missing.test.mjs"],
		["scripts/test/accept.mjs", "all", "--dry-run"],
		["scripts/test/browser.mjs", "all", "--dry-run"],
		["scripts/build/build.mjs", "cloudsoup"],
		["scripts/check/all.mjs", "--list"],
		["tests/addresses/run.mjs", "all", "--list"],
	]) {
		it(`N24.01 ${args.join(" ")} refuses Node 20 before doing work`, () => {
			const run = spawnSync(process.execPath, ["--import", stub, ...args], {
				cwd: site,
				encoding: "utf8",
			});
			assert.equal(run.stderr, "CTales requires Node.js 24 (found 20.20.2).\n");
			assert.equal(run.stdout, "");
			assert.equal(run.status, 1);
		});
	}

	it("N24.01 the single-file npm test refuses Node 20 before doing work", () => {
		const env = { ...process.env, NODE_OPTIONS: "--import=" + stub };
		delete env.NODE_TEST_CONTEXT;
		const run = spawnSync(
			"npm",
			[
				"run",
				"--silent",
				"test:file",
				"--",
				"tests/unit/shared/random.test.mjs",
			],
			{ cwd: site, encoding: "utf8", env },
		);
		assert.equal(run.stderr, "CTales requires Node.js 24 (found 20.20.2).\n");
		assert.equal(run.stdout, "");
		assert.equal(run.status, 1);
	});
});
