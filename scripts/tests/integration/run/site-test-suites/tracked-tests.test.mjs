// The suites refuse an indexed test that is missing, repeated or in the wrong product, and report a missing browser once.
import { buildFixtureGit } from "../../../../shared/testing/fixtures/git-fixture.mjs";
import { dirname } from "node:path";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
	mkdirSync,
	readFileSync,
	renameSync,
	rmSync,
	symlinkSync,
	writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { after, it } from "node:test";
import { fileURLToPath } from "node:url";
import {
	parseScript,
	readScriptNodes,
} from "../../../../shared/syntax/read-program.mjs";
import {
	writeSourceFiles,
	buildCheckFixtureTree,
	stopFixtureTrees,
} from "../../../../shared/testing/fixtures/check-tree.mjs";
import { runFixtureGit } from "../../../../shared/testing/fixtures/git-fixture.mjs";
import { requireTrackedTests } from "../../../../run/site-test-suites/site-test-suites.mjs";
import { assertPaths } from "../../../../../tests/support/assert-discovered-paths.mjs";

import {
	nodeVersionPath,
	unitTitle,
	testSource,
	preparedTest,
	site,
	unitProbe,
	runTests,
	recordedFiles,
	recordFile,
} from "./fixtures/package-test-suites-fixture.mjs";

const EXACT_PASS_1_LINES_PATTERN = /^# pass 1$/m;
const EXACT_PASS_2_LINES_PATTERN = /^# pass 2$/m;
const SOUP_UNIT_TEST_COMMAND_PATTERN =
	/^cloudsoup unit: node --test --test-reporter=tap --test-concurrency=\d+ (.+)$/m;
const INTEGRATION_SUITE_PROBE_PATTERN = /integration suite probe/;

after(stopFixtureTrees);

const acceptancePlan = (planSource, soupFiles) => {
	const paths = [
		"scripts/shared/delivery/write-parts.mjs",
		"src/shared/build/review-addresses.mjs",
		nodeVersionPath,
		"scripts/run/build-freshness/build-freshness.mjs",
		"scripts/run/site-acceptance/site-acceptance.mjs",
		"scripts/run/site-acceptance/settings.mjs",
		"scripts/shared/repository/report-run.mjs",
		"scripts/run/site-test-suites/site-test-suites.mjs",
	];
	const sources = Object.fromEntries(
		paths.map((path) => [path, readFileSync(new URL(path, site), "utf8")]),
	);
	const root = buildCheckFixtureTree({
		...sources,
		"scripts/shared/repository/acceptance-step-plan.mjs": planSource,
		"src/cloudsoup/build/config.mjs": {},
		...Object.fromEntries(soupFiles.map((path) => [path, testSource(path)])),
		"tests/unit/shared/reading.test.mjs": testSource("shared reading"),
		"tests/unit/cloudsunset/nested/register.test.mjs":
			testSource("Sunset register"),
	});
	writeSourceFiles(root);
	writeFileSync(
		join(root, "scripts/shared/repository/acceptance-step-plan.mjs"),
		planSource,
	);
	symlinkSync(
		fileURLToPath(new URL("tests/browser", site)),
		join(root, "tests/browser"),
		"dir",
	);
	return spawnSync(
		process.execPath,
		[
			"scripts/run/site-acceptance/site-acceptance.mjs",
			"cloudsoup",
			"--dry-run",
			"--skip-browser",
		],
		{ cwd: root, encoding: "utf8" },
	);
};

it("refuses a removed file when it leaves a required suite empty", () => {
	const result = runTests(
		["scripts/run/site-test-suites/site-test-suites.mjs", "all"],
		{
			remove: unitProbe,
		},
	);
	assert.equal(result.status, 1, result.stdout + result.stderr);
	assert.ok(
		result.stderr.includes("tests/unit: no .test.mjs files selected"),
		result.stderr,
	);
});

it("a missing indexed unit test fails the ordinary suite and names the file", () => {
	const path =
		"tests/unit/cloudsunset/features/register/engine/calendar-parameter.test.mjs";
	const args = ["test", "--", "unit"];
	const options = {
		files: { [path]: testSource("calendar parameter probe") },
		tracked: [path],
	};
	const missing = runTests(args, { ...options, remove: path });
	assert.equal(missing.status, 1, missing.stderr + missing.stdout);
	assert.ok(
		missing.stderr.includes(`${path}: missing test file`),
		missing.stderr,
	);
	const present = runTests(args, options);
	assert.equal(present.status, 0, present.stderr + present.stdout);
	assert.match(present.stdout, EXACT_PASS_2_LINES_PATTERN);
});

it("the ordinary unit suite runs the remaining test when a deletion is staged", () => {
	const path = "tests/unit/probes/retired.test.mjs";
	const run = runTests(["test", "--", "unit"], {
		files: { [path]: recordFile(testSource("retired unit case")) },
		unitSource: recordFile(testSource(unitTitle)),
		tracked: [path],
		remove: path,
		staged: true,
	});
	assert.equal(run.status, 0, run.stderr + run.stdout);
	assertPaths(recordedFiles(run.stdout), [unitProbe]);
	assert.match(run.stdout, EXACT_PASS_1_LINES_PATTERN);
});

it("a staged move to the tool suite is allowed while a staged site test deletion is refused", () => {
	const oldPath = "tests/unit/probes/moved.test.mjs";
	const movedPath = "scripts/run/script-tests/moved.test.mjs";
	const deletedPath = "tests/unit/probes/deleted.test.mjs";
	const scratch = buildCheckFixtureTree({
		[`worktree/${oldPath}`]: testSource("moved case"),
		[`worktree/${deletedPath}`]: testSource("deleted case"),
	});
	const root = join(scratch, "worktree");
	buildFixtureGit(root);
	runFixtureGit(root, "add", "--", oldPath, deletedPath);
	runFixtureGit(
		root,
		"-c",
		"user.name=Fixture",
		"-c",
		"user.email=fixture@example.com",
		"commit",
		"-qm",
		"Initial",
	);
	mkdirSync(dirname(join(root, movedPath)), { recursive: true });
	renameSync(join(root, oldPath), join(root, movedPath));
	runFixtureGit(root, "add", "-A", "--", oldPath, movedPath);
	const requireSiteTests = () =>
		requireTrackedTests(root, {
			folders: ["tests/unit"],
			suffixes: [".test.mjs"],
		});

	assert.doesNotThrow(requireSiteTests);

	rmSync(join(root, deletedPath));
	runFixtureGit(root, "add", "-u", "--", deletedPath);
	assert.throws(requireSiteTests, {
		message: `${deletedPath}: missing test file`,
	});
});

it("the build suite names an indexed integration test that is missing", () => {
	const path = "tests/integration/probes/missing.test.mjs";
	const result = runTests(
		["scripts/run/site-test-suites/site-test-suites.mjs", "build"],
		{
			files: { [path]: preparedTest("integration case") },
			tracked: [path],
			remove: path,
		},
	);
	assert.equal(result.status, 1, result.stderr + result.stdout);
	assert.ok(
		result.stderr.includes(`${path}: missing test file`),
		result.stderr,
	);
	assert.doesNotMatch(result.stdout, INTEGRATION_SUITE_PROBE_PATTERN);
});

it("names missing, repeated and wrong-product files in the real acceptance plan", () => {
	const source = readFileSync(
		new URL("scripts/shared/repository/acceptance-step-plan.mjs", site),
		"utf8",
	);
	const page = "tests/unit/cloudsoup/nested/page.test.mjs";
	const search = "tests/unit/cloudsoup/search.test.mjs";
	const sunset = "tests/unit/cloudsunset/nested/register.test.mjs";
	const planned = (runnerSource, files) => {
		const result = acceptancePlan(runnerSource, files);
		assert.equal(result.status, 0, result.stderr + result.stdout);

		const unit = result.stdout.match(SOUP_UNIT_TEST_COMMAND_PATTERN);

		assert.ok(unit, result.stdout);
		return unit[1].split(" ");
	};

	assertPaths(planned(source, [page, search]), [page, search]);
	assert.throws(
		() => assertPaths(planned(source, [search]), [page, search]),
		(error) => error.actual.missing.join() === page,
	);

	const functionNode = [
		...readScriptNodes(parseScript(source, "acceptance-step-plan.mjs")),
	].find(
		({ node }) =>
			node.type === "VariableDeclarator" &&
			node.id.name === "requiredTestFiles",
	).node.init;
	const returns = functionNode.body.body.filter(
		(node) => node.type === "ReturnStatement",
	);
	assert.equal(returns.length, 1);
	const [statement] = returns;
	const repeated =
		source.slice(0, statement.start) +
		"return [...files, files[0]].map(file => join(SITE, file));" +
		source.slice(statement.end);
	assert.throws(
		() => assertPaths(planned(repeated, [page, search]), [page, search]),
		(error) => error.actual.repeated.join() === page,
	);

	const relative = [...readScriptNodes(functionNode)].find(
		({ node }) =>
			node.type === "VariableDeclarator" && node.id.name === "relative",
	).node;
	const wrongProduct =
		source.slice(0, relative.init.start) +
		"'tests/unit/' + (scope === 'cloudsoup' ? 'cloudsunset' : scope)" +
		source.slice(relative.init.end);
	assert.throws(
		() => assertPaths(planned(wrongProduct, [page, search]), [page, search]),
		(error) => error.actual.unexpected.join() === sunset,
	);
});
