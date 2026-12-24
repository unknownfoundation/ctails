// The browser runner's one-at-a-time rule: the suites of tests/e2e/look/ and tests/e2e/table/ share one Chrome port, so
// Node's parallel files would collide on it; the runner alone holds the setting, no caller has to remember a flag.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { describe, it } from "node:test";

const runnerPath = new URL("../../runners/browser.mjs", import.meta.url);

// the lines the runner would execute, as arrays of Node's arguments, without starting Chrome or any test
function dryRun(...args) {
	return spawnSync(
		process.execPath,
		[runnerPath.pathname, ...args, "--dry-run"],
		{ encoding: "utf8" },
	);
}

function planOf(...args) {
	const run = dryRun(...args);
	assert.equal(run.status, 0, run.stderr || run.stdout);
	return run.stdout
		.trim()
		.split("\n")
		.map((line) => JSON.parse(line));
}
const testRunOf = (plan) => plan.find((args) => args.includes("--test"));
const concurrencyOf = (args) =>
	args.filter((arg) => arg.startsWith("--test-concurrency=")).at(-1);

describe("browser runner runs test files one at a time", () => {
	for (const suite of ["look", "table", "all"]) {
		it(`hands Node a concurrency of 1 for ${suite}`, () => {
			assert.equal(
				concurrencyOf(testRunOf(planOf(suite))),
				"--test-concurrency=1",
			);
		});
	}

	it("keeps the one-at-a-time setting last when a caller passes its own concurrency", () => {
		assert.equal(
			concurrencyOf(testRunOf(planOf("table", "--test-concurrency=8"))),
			"--test-concurrency=1",
		);
	});

	it("N24.04 hands Node explicit test files after the flags", () => {
		const args = testRunOf(planOf("table"));
		const files = args.slice(args.indexOf("--test-concurrency=1") + 1);
		assert.ok(
			files.includes("tests/browser/cloudforest/table/cloudforest.test.mjs"),
		);
		for (const file of files)
			assert.match(file, /^tests\/browser\/cloudforest\/table\/.+\.test\.mjs$/);
	});

	it("runs the built addresses after the tests for all, and alone never", () => {
		assert.equal(planOf("all").length, 2);
		assert.equal(planOf("look").length, 1);
	});

	it("N006 forwards the literal test-name filter once and keeps dry-run out of Node arguments", () => {
		const filter = "--test-name-pattern=Forest (reading|play) .*";
		const args = testRunOf(planOf("all", filter));
		assert.deepEqual(args.slice(0, 4), [
			"--test",
			"--test-reporter=tap",
			filter,
			"--test-concurrency=1",
		]);
		assert.ok(
			args.includes("tests/browser/cloudballoon/look/foot-emblem.test.mjs"),
		);
		assert.ok(!args.some((arg) => arg.endsWith("-browser.test.mjs")));
		assert.ok(
			args.includes("tests/browser/cloudforest/table/cloudforest.test.mjs"),
		);
		assert.equal(args.filter((arg) => arg === filter).length, 1);
	});

	it("N008 refuses an unknown suite and prints only the valid Look plan", () => {
		const unknown = dryRun("absent");
		assert.equal(unknown.status, 2, unknown.stderr + unknown.stdout);
		assert.match(unknown.stderr, /^browser suite: choose look, table or all$/m);
		assert.equal(unknown.stdout, "");
		const [look] = planOf("look");
		assert.deepEqual(look.slice(0, 3), [
			"--test",
			"--test-reporter=tap",
			"--test-concurrency=1",
		]);
		assert.ok(
			look.includes("tests/browser/cloudballoon/look/foot-emblem.test.mjs"),
		);
		assert.ok(
			look.includes("tests/browser/shared/addresses/page-keys.test.mjs"),
		);
		for (const file of look.slice(3))
			assert.match(
				file,
				/^tests\/browser\/(?:[^/]+\/look\/.+|shared\/addresses\/page-keys)\.test\.mjs$/,
			);
	});

	it("N24.04 starts every browser child with the default Node WebSocket client", () => {
		const [tests, addresses] = planOf("all");
		assert.equal(tests[0], "--test");
		assert.deepEqual(addresses, ["tests/e2e/addresses/run.mjs", "all"]);
	});

	for (const flags of [["--test-reporter=spec"], ["--test-reporter", "spec"]]) {
		it(`passes the requested reporter without a second reporter for ${flags.join(" ")}`, () => {
			const args = testRunOf(planOf("look", ...flags));
			assert.deepEqual(
				args.slice(1, args.indexOf("--test-concurrency=1")),
				flags,
			);
		});
	}
});
