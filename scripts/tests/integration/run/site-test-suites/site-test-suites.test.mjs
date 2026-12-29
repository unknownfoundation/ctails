// The test command runs only the unit suite when given no argument.
import assert from "node:assert/strict";
import { after, it } from "node:test";
import { stopFixtureTrees } from "../../../../shared/testing/fixtures/check-tree.mjs";
import { assertPaths } from "../../../../../tests/support/shared/assert-discovered-paths.mjs";
import {
	unitTitle,
	testSource,
	unitProbe,
	buildProbe,
	integrationProbe,
	runTests,
	recordedFiles,
	recordFile,
	preparedTest,
} from "./fixtures/package-test-suites-fixture.mjs";

const EXACT_TESTS_1_LINES_PATTERN = /^# tests 1$/m;

const REVIEW_BUILD_PROBE_PATTERN = /^review build probe$/gm;

const FULL_GATE_ARGUMENTS_PATTERN = /^\["test","all"\]$/m;

const TEST_USAGE_PATTERN =
	/^usage: npm test -- unit\|integration\|all \[<site\|shared>\]$/m;

const INVALID_SELECTION_WORK_PATTERN = /invalid selection/;

after(stopFixtureTrees);

it("bare npm test runs only the unit suite", () => {
	const run = runTests(["test"], {
		unitSource: recordFile(testSource(unitTitle)),
		files: {
			"scripts/run/gates/gates.mjs": 'console.log("full test gate probe");',
		},
	});
	assert.equal(run.status, 0, run.stderr + run.stdout);
	assertPaths(recordedFiles(run.stdout), [unitProbe]);
	assert.match(run.stdout, EXACT_TESTS_1_LINES_PATTERN);
});

it("the named unit and integration levels select only the requested site or shared suite", () => {
	const sites = ["cloudsoup", "cloudforest", "shared"];
	const files = Object.fromEntries(
		sites.flatMap((site) => [
			...(site === "shared" ? [] : [[`src/${site}/build/config.mjs`, {}]]),
			[`tests/unit/${site}/unit.test.mjs`, recordFile(testSource(site))],
			[
				`tests/integration/${site}/build.test.mjs`,
				recordFile(preparedTest(site)),
			],
		]),
	);
	files["prepare.mjs"] =
		'import { writeFileSync } from "node:fs"; if (process.env.SITE_STATE_ADDRESSES_ENABLED !== "1") throw Error("not a review build"); writeFileSync("prepared", ""); console.log("review build probe");';
	for (const site of ["cloudsoup", "shared"]) {
		for (const [level, folder, name] of [
			["unit", "unit", "unit"],
			["integration", "integration", "build"],
		]) {
			const run = runTests(["test", "--", level, site], { files });
			assert.equal(run.status, 0, run.stderr + run.stdout);
			assertPaths(recordedFiles(run.stdout), [
				`tests/${folder}/${site}/${name}.test.mjs`,
			]);
			assert.match(run.stdout, EXACT_TESTS_1_LINES_PATTERN);
			assert.equal(
				[...run.stdout.matchAll(REVIEW_BUILD_PROBE_PATTERN)].length,
				Number(level === "integration"),
			);
		}
	}
});

it("the unqualified integration level runs the built-site suites and all delegates to the full gate", () => {
	const build = runTests(["test", "--", "integration"], {
		unitSource: recordFile(testSource(unitTitle)),
		files: {
			[buildProbe]: recordFile(preparedTest("build probe")),
			[integrationProbe]: recordFile(preparedTest("integration probe")),
		},
	});
	assert.equal(build.status, 0, build.stderr + build.stdout);
	assertPaths(recordedFiles(build.stdout), [buildProbe, integrationProbe]);
	const all = runTests(["test", "--", "all"], {
		unitSource: 'throw Error("the unit runner must not bypass the full gate");',
		files: {
			"scripts/run/gates/gates.mjs":
				"console.log(JSON.stringify(process.argv.slice(2))); process.exitCode = 7;",
		},
	});
	assert.equal(all.status, 7, all.stderr + all.stdout);
	assert.match(all.stdout, FULL_GATE_ARGUMENTS_PATTERN);
});

it("the test command refuses extra arguments, unknown sites and an all scope", () => {
	for (const flags of [
		["all", "cloudsoup"],
		["unit", "unknown"],
		["integration", "unknown"],
		["unit", "shared", "extra"],
	]) {
		const run = runTests(["test", "--", ...flags], {
			unitSource: 'throw Error("invalid selection ran a unit test");',
			files: {
				"prepare.mjs": 'throw Error("invalid selection built");',
				"scripts/run/gates/gates.mjs":
					'throw Error("invalid selection ran gate");',
			},
		});
		assert.equal(run.status, 2, run.stderr + run.stdout);
		assert.match(run.stderr, TEST_USAGE_PATTERN);
		assert.doesNotMatch(
			run.stdout + run.stderr,
			INVALID_SELECTION_WORK_PATTERN,
		);
	}
});
