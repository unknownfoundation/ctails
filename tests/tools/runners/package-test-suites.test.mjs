import {
	buildFixtureGit,
	buildFixtureGitEnvironment,
} from "../../../scripts/shared/testing/fixtures/git-fixture.mjs";
import { buildTestScratch } from "../../../scripts/shared/testing/test-scratch.mjs";
import {
	olderNodePreload,
	bindNodeVersionRefusal,
} from "../../../scripts/shared/testing/fixtures/node-version-refusal.mjs";
import { execFileSync } from "node:child_process";
import { reportFixture } from "../../../scripts/shared/testing/fixtures/report-fixture.mjs";
import { roots } from "../../../scripts/shared/testing/roots.mjs";
import { dirname } from "node:path";
import { describe } from "node:test";
import { writeFileSync } from "node:fs";
// Probe npm's test entry points with one file from each suite.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
	cpSync,
	existsSync,
	mkdirSync,
	readdirSync,
	readFileSync,
	renameSync,
	rmSync,
	symlinkSync,
} from "node:fs";
import { join } from "node:path";
import { after, it } from "node:test";
import { fileURLToPath } from "node:url";
import {
	parseScript,
	readScriptNodes,
} from "../../../scripts/shared/syntax/read-program.mjs";
import {
	writeSourceFiles,
	buildCheckFixtureTree,
	buildOfflineNpmEnvironment,
	stopFixtureTrees,
	runCheck,
	writeBuildFixtureTools,
} from "../../../scripts/shared/testing/fixtures/check-tree.mjs";
import { runFixtureGit } from "../../../scripts/shared/testing/fixtures/git-fixture.mjs";
import { writeFixtureSiteRegistry } from "../../../scripts/shared/testing/site-registry.mjs";
import { requireTrackedTests } from "../../runners/suites.mjs";
import { assertPaths } from "../../support/assert-discovered-paths.mjs";
import { bindSiteScratchCases } from "../../support/site-runner-scratch.mjs";

const manifest = JSON.parse(
	readFileSync(new URL("../../../package.json", import.meta.url), "utf8"),
);
const levelsPath = new URL("../../runners/levels.mjs", import.meta.url);
const runnerPath = new URL("../../runners/suites.mjs", import.meta.url);
const runner = readFileSync(runnerPath, "utf8");
const browserRunnerPath = new URL("../../runners/browser.mjs", import.meta.url);
const browserRunner = readFileSync(browserRunnerPath, "utf8");
const nodeVersionPath = "scripts/shared/node/require-node-version.mjs";
const unitTitle = "unit suite probe";
const buildTitle = "build suite probe";
const integrationTitle = "integration suite probe";
const testSource = (title) =>
	'import { it } from "node:test";\nit(' +
	JSON.stringify(title) +
	", () => {});\n";
const preparedTest = (title) =>
	'import assert from "node:assert/strict";\nimport { existsSync } from "node:fs";\n' +
	testSource(title).replace(
		"() => {}",
		'() => assert.ok(existsSync("prepared"))',
	);
const site = new URL("../../../", import.meta.url);
const unitProbe = "tests/unit/probes/unit.test.mjs";
const buildProbe = "tests/unit/probes/nested/build.build.mjs";
const integrationProbe = "tests/integration/probes/nested/integration.test.mjs";

after(stopFixtureTrees);

function runTests(
	args,
	{
		unitSource = testSource(unitTitle),
		chrome = process.execPath,
		tableFails = false,
		files = {},
		remove,
		tracked = [],
		staged = false,
		prepared = false,
	} = {},
) {
	const root = buildCheckFixtureTree({
		"package.json": {
			...manifest,
			scripts: { ...manifest.scripts, build: "node prepare.mjs" },
		},
		"prepare.mjs":
			'import { writeFileSync } from "node:fs"; writeFileSync("prepared", "");',
		"tests/runners/suites.mjs": runner,
		"tests/runners/levels.mjs": readFileSync(levelsPath, "utf8"),
		"src/shared/build/review-addresses.mjs": readFileSync(
			new URL("src/shared/build/review-addresses.mjs", site),
			"utf8",
		),
		"tests/runners/browser.mjs": browserRunner,
		"tests/runners/browser-inventory.json": {
			look: { tests: 1, files: ["tests/browser/shared/look/probe.test.mjs"] },
			table: {
				tests: 2,
				files: [
					"tests/browser/cloudforest/table/cloudforest.test.mjs",
					"tests/browser/cloudforest/table/nested/setup.test.mjs",
				],
			},
		},
		...Object.fromEntries(
			[
				"tests/e2e/lib/browser.mjs",
				"tests/browser/shared/score.mjs",
				"tests/browser/shared/animation-ids.mjs",
			].map((path) => [path, readFileSync(new URL(path, site), "utf8")]),
		),
		[nodeVersionPath]: readFileSync(new URL(nodeVersionPath, site), "utf8"),
		"data/cloudsunset/register/index.json": { checkedOn: "2000-01-01" },
		[unitProbe]: unitSource,
		[buildProbe]: preparedTest(buildTitle),
		[integrationProbe]: preparedTest(integrationTitle),
		"tests/integration/probes/nested/fixture.mjs": testSource(
			"integration helper probe",
		),
		"tests/browser/shared/look/probe.test.mjs": testSource("look suite probe"),
		"tests/browser/cloudforest/table/cloudforest.test.mjs": testSource(
			"table suite probe",
		).replace(
			"() => {}",
			tableFails
				? '() => { throw new Error("planted startup failure"); }'
				: '() => { if (!globalThis.WebSocket) throw new Error("WebSocket is missing"); }',
		),
		"tests/browser/cloudforest/table/nested/setup.test.mjs": testSource(
			"nested table suite probe",
		),
		"tests/e2e/addresses/run.mjs": [
			'import assert from "node:assert/strict";',
			"assert.ok(globalThis.WebSocket);",
			'assert.deepEqual(process.argv.slice(2), ["all"]);',
			'console.log("built address suite probe");',
		].join("\n"),
		...files,
	});
	writeSourceFiles(root);
	const git = (...args) => {
		const result = spawnSync("git", args, {
			cwd: root,
			encoding: "utf8",
			env: buildFixtureGitEnvironment(root),
		});
		assert.equal(result.status, 0, result.stderr);
	};
	if (tracked.length) {
		buildFixtureGit(root);
		git("add", "--", ...tracked);
		if (staged)
			git(
				"-c",
				"user.name=Fixture",
				"-c",
				"user.email=fixture@example.com",
				"commit",
				"-qm",
				"Initial",
			);
	}
	if (remove) rmSync(join(root, remove));
	if (staged) git("add", "-u", "--", remove);
	const env = { ...process.env, CHROME: chrome };
	// Start a separate test runner so the probe gets its own TAP report.
	delete env.NODE_TEST_CONTEXT;
	delete env.SITE_TEST_BUILD_READY;
	if (prepared) env.SITE_TEST_BUILD_READY = "1";
	const [entry] = args;
	return spawnSync(
		entry === "test" || entry === "run" ? "npm" : process.execPath,
		args,
		{
			cwd: root,
			encoding: "utf8",
			env:
				entry === "test" || entry === "run"
					? buildOfflineNpmEnvironment(env)
					: env,
		},
	);
}

function recordedFiles(stdout) {
	return [...stdout.matchAll(/^# ran ((?:scripts|tests)\/.+)$/gm)].map(
		([, path]) => path,
	);
}

function recordFile(source) {
	return (
		source +
		`\nimport { fileURLToPath } from 'node:url';
    import { relative } from 'node:path';
    console.log('ran ' + relative(process.cwd(), fileURLToPath(import.meta.url)));
  `
	);
}

function acceptancePlan(acceptSource, soupFiles) {
	const paths = [
		"scripts/shared/delivery/write-parts.mjs",
		"src/shared/build/review-addresses.mjs",
		nodeVersionPath,
		"tests/runners/build-freshness.mjs",
		"scripts/shared/repository/report-run.mjs",
		"tests/runners/suites.mjs",
		"tests/runners/browser-inventory.json",
	];
	const sources = Object.fromEntries(
		paths.map((path) => [path, readFileSync(new URL(path, site), "utf8")]),
	);
	const root = buildCheckFixtureTree({
		...sources,
		"tests/runners/accept.mjs": acceptSource,
		"src/cloudsoup/build/config.mjs": {},
		...Object.fromEntries(soupFiles.map((path) => [path, testSource(path)])),
		"tests/unit/shared/reading.test.mjs": testSource("shared reading"),
		"tests/unit/cloudsunset/nested/register.test.mjs":
			testSource("Sunset register"),
	});
	writeSourceFiles(root);
	for (const path of ["tests/e2e/addresses", "tests/e2e/lib"]) {
		const target = join(root, path);
		mkdirSync(dirname(target), { recursive: true });
		symlinkSync(fileURLToPath(new URL(path, site)), target, "dir");
	}
	return spawnSync(
		process.execPath,
		["tests/runners/accept.mjs", "cloudsoup", "--dry-run", "--skip-browser"],
		{ cwd: root, encoding: "utf8" },
	);
}

for (const [script, expectedTitles] of [
	["all", [unitTitle, buildTitle, integrationTitle]],
	["unit", [unitTitle]],
	["build", [buildTitle, integrationTitle]],
]) {
	it(`N24.02 ${script} reports the requested test files exactly once in TAP`, () => {
		const run = runTests(
			script === "unit"
				? ["test", "--", "unit"]
				: ["tests/runners/suites.mjs", script],
		);
		assert.equal(run.status, 0, run.stderr || run.stdout);
		const titles = [...run.stdout.matchAll(/^# Subtest: (.+)$/gm)].map(
			([, title]) => title,
		);
		assert.deepEqual(titles.sort(), [...expectedTitles].sort());
		assert.match(
			run.stdout,
			new RegExp("^# tests " + expectedTitles.length + "$", "m"),
		);
	});
}

it("bare npm test runs only the unit suite", () => {
	const run = runTests(["test"], {
		unitSource: recordFile(testSource(unitTitle)),
		files: {
			"scripts/run/gates/gates.mjs": 'console.log("full test gate probe");',
		},
	});
	assert.equal(run.status, 0, run.stderr + run.stdout);
	assertPaths(recordedFiles(run.stdout), [unitProbe]);
	assert.match(run.stdout, /^# tests 1$/m);
});

const products = ["cloudballoon", "cloudforest", "cloudsoup", "cloudsunset"];
const distributions = ["dist"];
const publishedScript = "const query = new URLSearchParams();";
const reviewScript = "const query = new URLSearchParams(location.search);";

function distributionContents(root) {
	return distributions.map((folder) => {
		const dist = join(root, folder);
		return [
			folder,
			existsSync(dist)
				? readdirSync(dist, { recursive: true, withFileTypes: true })
						.map((entry) => {
							const path = join(entry.parentPath, entry.name);
							return [
								path.slice(dist.length + 1),
								entry.isDirectory() ? null : readFileSync(path, "utf8"),
							];
						})
						.sort(([first], [second]) => first.localeCompare(second))
				: null,
		];
	});
}

for (const hasPublishedBuild of [true, false]) {
	it(
		hasPublishedBuild
			? "the build suite preserves a plain distribution and its publication check"
			: "the build suite leaves distribution folders absent when no builds existed",
		() => {
			const delivered = products.map((product) => `dist/${product}`);
			const root = buildCheckFixtureTree({
				"package.json": {
					...manifest,
					scripts: { ...manifest.scripts, build: "node prepare.mjs" },
				},
				"prepare.mjs": `import { mkdirSync, writeFileSync } from 'node:fs';
        const review = process.env.SITE_REVIEW_ADDRESSES === '1';
        for (const folder of ${JSON.stringify(delivered)}) {
          mkdirSync(folder, { recursive: true });
          writeFileSync(folder + '/index.html', '<script src="home.js"></script>');
          writeFileSync(folder + '/home.js', review ? ${JSON.stringify(reviewScript)} : ${JSON.stringify(publishedScript)});
        }`,
				...Object.fromEntries(
					products.map((product) => [
						`src/${product}/page-registry.json`,
						{ pages: {}, states: [] },
					]),
				),
				"tests/unit/probes/review.build.mjs": `import { it } from 'node:test';
        import assert from 'node:assert/strict';
        import { readFileSync } from 'node:fs';
        it('the build test sees the review distribution', () => {
          for (const folder of ${JSON.stringify(delivered)}) {
            assert.equal(readFileSync(folder + '/home.js', 'utf8'), ${JSON.stringify(reviewScript)});
          }
        });`,
				...(hasPublishedBuild
					? Object.fromEntries(
							delivered.flatMap((folder) => [
								[folder + "/index.html", '<script src="home.js"></script>'],
								[folder + "/home.js", publishedScript],
							]),
						)
					: {}),
			});
			writeBuildFixtureTools(root);
			cpSync(runnerPath, join(root, "tests/runners/suites.mjs"));
			const env = { ...process.env };
			delete env.NODE_TEST_CONTEXT;
			delete env.SITE_TEST_BUILD_READY;
			delete env.SITE_REVIEW_ADDRESSES;
			const check = () => runCheck("review-addresses", root);
			if (hasPublishedBuild) {
				const before = check();
				assert.equal(before.code, 0, before.lines.join("\n"));
				assert.equal(
					before.last,
					"review-addresses: 4 published pages read, 4 scripts read, 0 findings",
				);
			}
			const before = distributionContents(root);
			assert.equal(
				before.filter(([, contents]) => contents !== null).length,
				hasPublishedBuild ? distributions.length : 0,
			);
			writeFixtureSiteRegistry(root, { includeAllSites: true });
			const run = spawnSync(
				process.execPath,
				["tests/runners/suites.mjs", "build"],
				{
					cwd: root,
					encoding: "utf8",
					env,
				},
			);
			assert.equal(run.status, 0, run.stdout + run.stderr);
			assert.match(
				run.stdout,
				/^ok \d+ - the build test sees the review distribution$/m,
			);
			assert.match(run.stdout, /^# pass 1$/m);
			const after = distributionContents(root);
			const checked = hasPublishedBuild ? check() : null;
			assert.deepEqual(
				{ after, checkExit: checked?.code ?? null },
				{ after: before, checkExit: hasPublishedBuild ? 0 : null },
			);
		},
	);
}

it("a failed build restores every prior distribution and publication file", () => {
	const delivered = products.map((product) => `dist/${product}`);
	const root = buildCheckFixtureTree({
		"package.json": {
			...manifest,
			scripts: { ...manifest.scripts, build: "node prepare.mjs" },
		},
		"prepare.mjs": `import { mkdirSync, writeFileSync } from 'node:fs';
      const balloon = 'dist/cloudballoon';
      const forest = 'dist/cloudforest';
      mkdirSync(balloon, { recursive: true });
      writeFileSync(balloon + '/index.html', '<script src="home.js"></script>');
      writeFileSync(balloon + '/home.js', ${JSON.stringify(reviewScript)});
      mkdirSync(forest, { recursive: true });
      writeFileSync(forest + '/home.js', ${JSON.stringify(reviewScript)});
      console.error('midway build failed after writing review output');
      process.exitCode = 1;`,
		...Object.fromEntries(
			products.map((product) => [
				`src/${product}/page-registry.json`,
				{ pages: {}, states: [] },
			]),
		),
		...Object.fromEntries(
			delivered.flatMap((folder) => [
				[folder + "/index.html", '<script src="home.js"></script>'],
				[folder + "/home.js", publishedScript],
			]),
		),
		"dist/robots.txt": "User-agent: *\nDisallow:\n",
		"tests/unit/probes/review.build.mjs": testSource(buildTitle),
	});
	writeBuildFixtureTools(root);
	cpSync(runnerPath, join(root, "tests/runners/suites.mjs"));
	writeFixtureSiteRegistry(root, { includeAllSites: true });
	const env = { ...process.env };
	delete env.NODE_TEST_CONTEXT;
	delete env.SITE_TEST_BUILD_READY;
	delete env.SITE_REVIEW_ADDRESSES;
	const check = () => runCheck("review-addresses", root);
	const published = check();
	assert.equal(published.code, 0, published.lines.join("\n"));
	assert.equal(
		published.last,
		"review-addresses: 4 published pages read, 4 scripts read, 0 findings",
	);
	const before = distributionContents(root);
	assert.equal(
		before.filter(([, contents]) => contents !== null).length,
		distributions.length,
	);

	const run = spawnSync(
		process.execPath,
		["tests/runners/suites.mjs", "build"],
		{
			cwd: root,
			encoding: "utf8",
			env,
		},
	);
	assert.equal(run.status, 1, run.stdout + run.stderr);
	assert.match(
		run.stderr,
		/^midway build failed after writing review output$/m,
	);
	assert.doesNotMatch(run.stdout, /^# Subtest:/m);
	assert.deepEqual(distributionContents(root), before);
	const restored = check();
	assert.equal(restored.code, 0, restored.lines.join("\n"));
	assert.equal(restored.last, published.last);
});

it("RR.01 reuses a prepared review build and refuses prepared publication output", () => {
	const press = "dist/shared/sound/press.js";
	for (const [query, expected] of [
		["", 1],
		["location.search", 0],
	]) {
		const run = runTests(["tests/runners/suites.mjs", "build"], {
			prepared: true,
			files: {
				prepared: "",
				"scripts/shared/browser-bundles/build-sound-script.mjs": readFileSync(
					new URL(
						"scripts/shared/browser-bundles/build-sound-script.mjs",
						site,
					),
					"utf8",
				),
				"scripts/shared/browser-bundles/read-sound-cues.mjs": readFileSync(
					new URL("scripts/shared/browser-bundles/read-sound-cues.mjs", site),
					"utf8",
				),
				"scripts/shared/config/bundles.mjs": readFileSync(
					new URL("scripts/shared/config/bundles.mjs", site),
					"utf8",
				),
				"scripts/shared/delivery/script-addresses.mjs": readFileSync(
					new URL("scripts/shared/delivery/script-addresses.mjs", site),
					"utf8",
				),
				"scripts/shared/browser-bundles/build-browser-bundle.mjs": readFileSync(
					new URL(
						"scripts/shared/browser-bundles/build-browser-bundle.mjs",
						site,
					),
					"utf8",
				),
				"scripts/shared/browser-bundles/list-browser-modules.mjs": readFileSync(
					new URL(
						"scripts/shared/browser-bundles/list-browser-modules.mjs",
						site,
					),
					"utf8",
				),
				"scripts/shared/browser-bundles/list-syntax-nodes.mjs": readFileSync(
					new URL("scripts/shared/browser-bundles/list-syntax-nodes.mjs", site),
					"utf8",
				),
				"scripts/shared/browser-bundles/read-module-bindings.mjs": readFileSync(
					new URL(
						"scripts/shared/browser-bundles/read-module-bindings.mjs",
						site,
					),
					"utf8",
				),
				[press]: "const SOUND_QUERY = new URLSearchParams(" + query + ");",
			},
		});
		assert.equal(run.status, expected, run.stdout + run.stderr);
		if (expected)
			assert.match(run.stderr, /prepared output is not a review build/);
		else assert.match(run.stdout, /^# pass 2$/m);
	}
});

it("the all selector still runs the build suite when a unit test fails", () => {
	const run = runTests(["tests/runners/suites.mjs", "all"], {
		unitSource: testSource(unitTitle).replace(
			"() => {}",
			'() => { throw new Error("planted failure"); }',
		),
	});
	assert.equal(run.status, 1, run.stderr || run.stdout);
	assert.match(run.stdout, /not ok \d+ - unit suite probe/);
	assert.match(run.stdout, /ok \d+ - build suite probe/);
	assert.match(run.stdout, /ok \d+ - integration suite probe/);
});

it("a failed build leaves only the all suite’s unit tests to run", () => {
	const files = { "prepare.mjs": "process.exitCode = 1;" };
	const all = runTests(["tests/runners/suites.mjs", "all"], { files });
	assert.equal(all.status, 1, all.stderr + all.stdout);
	assert.match(all.stdout, /^ok \d+ - unit suite probe$/m);
	assert.doesNotMatch(
		all.stdout,
		/^# Subtest: (?:build|integration) suite probe$/m,
	);

	const build = runTests(["tests/runners/suites.mjs", "build"], { files });
	assert.equal(build.status, 1, build.stderr + build.stdout);
	assert.doesNotMatch(build.stdout, /^# Subtest:/m);
});

it("N011, N24.02 and N24.05 report the exact nested site test files in TAP", () => {
	const nestedUnit = "tests/tools/runners/nested/units.test.mjs";
	const files = {
		[unitProbe]: recordFile(testSource(unitTitle)),
		[nestedUnit]: recordFile(testSource("nested unit probe")),
		[buildProbe]: recordFile(preparedTest(buildTitle)),
		[integrationProbe]: recordFile(preparedTest(integrationTitle)),
		"tests/integration/git/nested/test-decoy.mjs": recordFile(
			testSource("Git helper"),
		),
	};
	for (const [args, expected] of [
		[
			["test", "--", "unit"],
			[nestedUnit, unitProbe],
		],
		[
			["tests/runners/suites.mjs", "build"],
			[buildProbe, integrationProbe],
		],
		[
			["tests/runners/suites.mjs", "all"],
			[buildProbe, integrationProbe, nestedUnit, unitProbe],
		],
	]) {
		const result = runTests(args, { files });
		assert.equal(result.status, 0, result.stderr + result.stdout);
		assertPaths(recordedFiles(result.stdout), expected);
	}
});

it("N011 refuses a removed file when it leaves a required suite empty", () => {
	const result = runTests(["tests/runners/suites.mjs", "all"], {
		remove: buildProbe,
	});
	assert.equal(result.status, 1, result.stdout + result.stderr);
	assert.ok(
		result.stderr.includes("tests/unit: no .build.mjs files selected"),
		result.stderr,
	);
});

it("SC.02 a missing indexed unit test fails the ordinary suite and names the file", () => {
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
		missing.stderr.includes(path + ": missing test file"),
		missing.stderr,
	);
	const present = runTests(args, options);
	assert.equal(present.status, 0, present.stderr + present.stdout);
	assert.match(present.stdout, /^# pass 2$/m);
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
	assert.match(run.stdout, /^# pass 1$/m);
});

it("a staged move to the tool suite is allowed while a staged site test deletion is refused", () => {
	const oldPath = "tests/unit/probes/moved.test.mjs";
	const movedPath = "scripts/run/script-tests/moved.test.mjs";
	const deletedPath = "tests/unit/probes/deleted.test.mjs";
	const scratch = buildCheckFixtureTree({
		["worktree/" + oldPath]: testSource("moved case"),
		["worktree/" + deletedPath]: testSource("deleted case"),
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
		message: deletedPath + ": missing test file",
	});
});

it("SC.02 the build suite names an indexed integration test that is missing", () => {
	const path = "tests/integration/probes/missing.test.mjs";
	const result = runTests(["tests/runners/suites.mjs", "build"], {
		files: { [path]: preparedTest("integration case") },
		tracked: [path],
		remove: path,
	});
	assert.equal(result.status, 1, result.stderr + result.stdout);
	assert.ok(
		result.stderr.includes(path + ": missing test file"),
		result.stderr,
	);
	assert.doesNotMatch(result.stdout, /integration suite probe/);
});

it("N011 names missing, repeated and wrong-product files in the real acceptance plan", () => {
	const source = readFileSync(
		new URL("tests/runners/accept.mjs", site),
		"utf8",
	);
	const page = "tests/unit/cloudsoup/nested/page.build.mjs";
	const search = "tests/unit/cloudsoup/search.test.mjs";
	const sunset = "tests/unit/cloudsunset/nested/register.test.mjs";
	const planned = (runnerSource, files) => {
		const result = acceptancePlan(runnerSource, files);
		assert.equal(result.status, 0, result.stderr + result.stdout);

		const unit = result.stdout.match(
			/^cloudsoup unit: node --test --test-reporter=tap --test-concurrency=\d+ (.+)$/m,
		);

		assert.ok(unit, result.stdout);
		return unit[1].split(" ");
	};

	assertPaths(planned(source, [page, search]), [page, search]);
	assert.throws(
		() => assertPaths(planned(source, [search]), [page, search]),
		(error) => error.actual.missing.join() === page,
	);

	const functionNode = [
		...readScriptNodes(parseScript(source, "accept.mjs")),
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

it("N007 and N24.04 run Look, Forest table and all built addresses with the built-in WebSocket and report a failed suite", () => {
	const clean = runTests(["tests/runners/browser.mjs", "all"]);
	assert.equal(clean.status, 0, clean.stderr || clean.stdout);
	assert.match(clean.stdout, /ok \d+ - look suite probe/);
	assert.match(clean.stdout, /ok \d+ - table suite probe/);
	assert.match(clean.stdout, /ok \d+ - nested table suite probe/);
	assert.equal(clean.stdout.split("built address suite probe").length - 1, 1);
	const failure = runTests(["tests/runners/browser.mjs", "all"], {
		tableFails: true,
	});
	assert.equal(failure.status, 1, failure.stderr || failure.stdout);
	assert.match(failure.stdout, /ok \d+ - look suite probe/);
	assert.match(failure.stdout, /not ok \d+ - table suite probe/);
	assert.match(failure.stdout, /built address suite probe/);
});

it("reports a missing Chrome executable once before starting the browser suites", () => {
	const run = runTests(["tests/runners/browser.mjs", "all"], {
		chrome: "/unavailable-ctales-browser",
	});
	assert.equal(run.status, 2, run.stderr || run.stdout);
	assert.equal(run.stderr.match(/CHROME is not an executable/g)?.length, 1);
	assert.doesNotMatch(run.stdout, /Subtest:|built address suite probe/);
});

describe("site command groups", () => {
	const testsGuide = new URL("docs/development/tests.md", site);
	const run = (executable, ...args) =>
		spawnSync(executable, args, { cwd: site, encoding: "utf8" });

	it("RP.05 gives current destinations for the check, test and acceptance transcripts", () => {
		const testing = readFileSync(testsGuide, "utf8");
		assert.match(
			testing,
			/^\| `reports\/tests\/` \| Full test gate transcript\./m,
		);
		assert.match(
			testing,
			/^\| `reports\/acceptance\/` \| One transcript per acceptance run/m,
		);
	});

	it("RP.05 sends saved address lists and their browser readers to the same reports", () => {
		const lines = readFileSync(testsGuide, "utf8").split("\n");
		for (const [writer, name] of [
			["tests/e2e/pages/same-tree.mjs", "soup-tree-changes"],
			["scripts/report/changed-pages/changed-pages.mjs", "changed-cloudsoup"],
		]) {
			const path = "reports/addresses/" + name + ".txt";
			assert.deepEqual(
				lines.filter(
					(line) =>
						line.startsWith("node " + writer + " ") && line.includes("--list="),
				),
				[`node ${writer} cloudsoup --against="$REFERENCE" --list=${path}`],
			);
			assert.ok(
				lines.some(
					(line) =>
						line.startsWith("node tests/e2e/frames/run.mjs") &&
						line.endsWith("--only=" + path),
				),
				path,
			);
		}
		assert.ok(
			lines.some(
				(line) =>
					line.startsWith("node tests/e2e/lib/shards.mjs frames ") &&
					line.endsWith("--only=reports/addresses/changed-cloudsoup.txt"),
			),
		);
	});

	it("CB.08 the grouped selectors list their accepted arguments on refusal", () => {
		for (const [name, choices] of [
			[
				[process.execPath, "scripts/build/product/product.mjs"],
				/cloudballoon.*cloudforest.*cloudsoup.*cloudsunset/s,
			],
			[["npm", "test", "--"], /^usage: npm test -- unit\|smoke\|full$/m],
			[[process.execPath, "tests/runners/browser.mjs"], /look.*table.*all/s],
		]) {
			const result = run(...name, "absent");
			assert.notEqual(result.status, 0);
			assert.match(result.stderr, choices);
			if (name[0] === "npm")
				assert.doesNotMatch(result.stderr, /^usage:.*\bchange\b/m);
		}
	});
});

describe("site command runtime", () => {
	const addressesArgs = ["tests/e2e/addresses/run.mjs", "all", "--list-all"];

	for (const args of [
		["tests/runners/suites.mjs", "unit", "--unknown"],
		["tests/runners/accept.mjs", "all", "--dry-run"],
		["tests/runners/browser.mjs", "all", "--dry-run"],
		addressesArgs,
	]) {
		bindNodeVersionRefusal(args);
	}

	it("the address refusal probe uses options the address runner accepts", () => {
		const result = spawnSync(process.execPath, [...addressesArgs, "extra"], {
			cwd: site,
			encoding: "utf8",
		});

		assert.equal(result.status, 2, result.stderr);
		assert.match(result.stderr, /^built-addresses: choose all or one of /m);
	});
	it("N24.01 the unit test level refuses Node 20 before doing work", () => {
		const env = {
			...process.env,
			NODE_OPTIONS: "--import=" + olderNodePreload,
		};
		delete env.NODE_TEST_CONTEXT;
		const run = spawnSync("npm", ["test", "--silent", "--", "unit"], {
			cwd: site,
			encoding: "utf8",
			env: buildOfflineNpmEnvironment(env),
		});
		assert.equal(run.stderr, "CTales requires Node.js 24 (found 20.20.2).\n");
		assert.equal(run.stdout, "");
		assert.equal(run.status, 1);
	});
});
describe("site runner scratch", () => {
	function prepareSiteScratch(root) {
		cpSync(new URL("tests/runners/", site), join(root, "tests/runners"), {
			recursive: true,
		});
		cpSync(new URL("tests/e2e/lib/", site), join(root, "tests/e2e/lib"), {
			recursive: true,
		});
		cpSync(
			new URL("tests/browser/shared/", site),
			join(root, "tests/browser/shared"),
			{ recursive: true },
		);
		// The skipped-browser entry never opens addresses; it still calls its real child-log allocator.
		writeFileSync(
			join(root, "tests/e2e/lib/shards.mjs"),
			`export const checkAddressObservations = () => {};
    export const formatAddressObservation = () => {};
    export const planAddresses = () => {};
    export const readAddressCounts = () => {};`,
		);
	}
	const commands = [
		[
			"acceptance child logs",
			"site-accept-",
			(root) => [
				join(root, "tests/runners/accept.mjs"),
				"cloudsunset",
				"--skip-browser",
			],
		],
		[
			"review build suite",
			"ctales-suite-",
			(root) => [join(root, "tests/runners/suites.mjs"), "build"],
		],
		[
			"reference build",
			"build-reference-",
			(root) => [
				"--input-type=module",
				"-e",
				`import { openBuildReference } from './scripts/shared/testing/build-reference.mjs'; openBuildReference('HEAD', ${JSON.stringify(root)});`,
			],
		],
		[
			"browser profile",
			"tests-profile-",
			() => [
				"--input-type=module",
				"-e",
				`import { browser } from './tests/e2e/lib/browser.mjs'; await browser(9739, { env: {...process.env, CHROME: process.execPath} });`,
			],
		],
	];
	bindSiteScratchCases(commands, prepareSiteScratch);
});
it("the acceptance plan prints runnable paths for all five planned steps", () => {
	const root = fileURLToPath(site);
	const result = spawnSync(
		process.execPath,
		[join(root, "tests/runners/accept.mjs"), "cloudsunset", "--dry-run"],
		{ cwd: root, encoding: "utf8" },
	);
	assert.equal(result.status, 0, result.stderr + result.stdout);
	const steps = [
		...result.stdout.matchAll(
			/^cloudsunset (unit|shared|checks|addresses|look): node (.+)$/gm,
		),
	];
	assert.deepEqual(
		steps.map(([, name]) => name),
		["unit", "shared", "checks", "addresses", "look"],
	);
	const paths = steps.flatMap(([, , args]) =>
		args.split(" ").filter((arg) => arg.endsWith(".mjs")),
	);
	assert.ok(paths.length >= 5);
	assert.deepEqual(
		paths.filter((path) => !existsSync(join(root, path))),
		[],
	);
});
{
	const SCRIPT = fileURLToPath(
		new URL("scripts/report/changed-pages/changed-pages.mjs", site),
	);
	function write(root, path, bytes) {
		const file = join(root, path);
		mkdirSync(dirname(file), { recursive: true });
		writeFileSync(file, bytes);
	}
	it("every comparison uses a prepared reference and refuses a source-only revision", (t) => {
		const root = buildTestScratch("unbuilt-reference-");
		t.after(() => rmSync(root, { recursive: true, force: true }));
		const site = "cloudsoup";
		const productPage = site + "/index.html";
		write(root, "src/cloudsoup/page-registry.json", '{"states":[]}');
		const git = (...args) =>
			execFileSync("git", ["-C", root, ...args], {
				encoding: "utf8",
				env: buildFixtureGitEnvironment(root),
			});
		buildFixtureGit(root);
		git("add", ".");
		const source = git("write-tree").trim();
		write(root, "dist/index.html", "<p>All sites</p>");
		write(root, "dist/" + productPage, "<p>Before</p>");
		git("add", ".");
		const built = git("write-tree").trim();
		write(root, "dist/" + productPage, "<p>After</p>");
		const output = join(reportFixture(t, "addresses"), "changed.txt");
		const base = new URL("../../../", import.meta.url);
		for (const [file, args, exit] of [
			[SCRIPT, [], 0],
			[
				fileURLToPath(
					new URL("scripts/shared/build-comparison/compare-pages.mjs", base),
				),
				["--strict"],
				1,
			],
			[
				fileURLToPath(
					new URL("scripts/shared/build-comparison/compare-trees.mjs", base),
				),
				["--list=" + output],
				0,
			],
		]) {
			const run = (reference) =>
				spawnSync(
					process.execPath,
					[file, site, "--root=" + root, "--against=" + reference, ...args],
					{ encoding: "utf8" },
				);
			const unbuilt = run(source);
			assert.equal(unbuilt.status, 2, unbuilt.stdout + unbuilt.stderr);
			assert.match(unbuilt.stderr, /reference.+no built HTML.+prepared/i);
			const compared = run(built);
			assert.equal(compared.status, exit, compared.stdout + compared.stderr);
		}
		assert.throws(
			() => roots(site, ["--root=" + root, "--against=" + source]),
			/no built HTML.+prepared/i,
		);
		const opened = roots(site, ["--root=" + root, "--against=" + built]);
		try {
			assert.equal(
				readFileSync(opened.a.path(productPage), "utf8"),
				"<p>Before</p>",
			);
		} finally {
			opened.done();
		}
		assert.equal(readFileSync(output, "utf8"), "cloudsoup/index.html\n");
	});
}
