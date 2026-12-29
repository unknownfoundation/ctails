// A failed or prepared review build restores every distribution file and leaves the unit tests of the all suite to run.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { cpSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { after, it } from "node:test";
import {
	buildCheckFixtureTree,
	stopFixtureTrees,
	runCheck,
	writeBuildFixtureTools,
} from "../../../../shared/testing/fixtures/check-tree.mjs";
import { writeFixtureSiteRegistry } from "../../../../shared/testing/site-registry.mjs";
import { assertPaths } from "../../../../../tests/support/shared/assert-discovered-paths.mjs";
import {
	manifest,
	runnerPath,
	unitTitle,
	buildTitle,
	integrationTitle,
	testSource,
	preparedTest,
	site,
	unitProbe,
	buildProbe,
	integrationProbe,
	runTests,
	recordedFiles,
	recordFile,
	products,
	distributions,
	distributionInventory,
	publishedScript,
	reviewScript,
	distributionContents,
} from "./fixtures/package-test-suites-fixture.mjs";

const MIDWAY_REVIEW_BUILD_FAILURE_PATTERN =
	/^midway build failed after writing review output$/m;

const LEADING_SUBTEST_LINES_PATTERN = /^# Subtest:/m;

const PREPARED_OUTPUT_IS_NOT_REVIEW_BUILD_PATTERN =
	/prepared output is not a review build/;

const EXACT_PASS_2_LINES_PATTERN = /^# pass 2$/m;

const NOT_OK_DIGIT_UNIT_SUITE_PROBE_PATTERN = /not ok \d+ - unit suite probe/;

const OK_DIGIT_BUILD_SUITE_PROBE_PATTERN = /ok \d+ - build suite probe/;

const OK_DIGIT_INTEGRATION_SUITE_PROBE_PATTERN =
	/ok \d+ - integration suite probe/;

const EXACT_OK_DIGIT_UNIT_SUITE_PROBE_LINES_PATTERN =
	/^ok \d+ - unit suite probe$/m;

const SUITE_PROBE_SUBTEST_PATTERN =
	/^# Subtest: (?:build|integration) suite probe$/m;

const REVIEW_BUILD_TEST_PASSED_PATTERN =
	/^ok \d+ - the build test sees the review distribution$/m;

const EXACT_PASS_1_LINES_PATTERN = /^# pass 1$/m;

const buildReviewFixture = ({
	prepare,
	probe,
	hasPublishedBuild = true,
	extraFiles = {},
}) => {
	const delivered = products.map((product) => `dist/${product}`);
	const root = buildCheckFixtureTree({
		"package.json": {
			...manifest,
			scripts: { ...manifest.scripts, build: "node prepare.mjs" },
		},
		"prepare.mjs": prepare,
		...Object.fromEntries(
			products.map((product) => [
				`src/${product}/page-registry.json`,
				{ pages: {}, states: [] },
			]),
		),
		...(hasPublishedBuild
			? {
					[distributionInventory]: "published inventory",
					...Object.fromEntries(
						delivered.flatMap((folder) => [
							[`${folder}/index.html`, '<script src="home.js"></script>'],
							[`${folder}/home.js`, publishedScript],
						]),
					),
				}
			: {}),
		...extraFiles,
		"tests/integration/probes/review.test.mjs": probe,
	});
	writeBuildFixtureTools(root);
	cpSync(runnerPath, join(root, "scripts/run/site-test-suites.mjs"));
	return root;
};

const readReviewBuildEnvironment = () => {
	const {
		NODE_TEST_CONTEXT: _nodeTestContext,
		SITE_TEST_BUILD_READY: _siteTestBuildReady,
		SITE_STATE_ADDRESSES_ENABLED: _siteReviewAddresses,
		...env
	} = { ...process.env };
	return env;
};

after(stopFixtureTrees);

it("a failed build restores every prior distribution and publication file", () => {
	const root = buildReviewFixture({
		prepare: `import { mkdirSync, writeFileSync } from 'node:fs';
      import { dirname } from 'node:path';
      const inventory = ${JSON.stringify(distributionInventory)};
      mkdirSync(dirname(inventory), { recursive: true });
      writeFileSync(inventory, 'failed review inventory');
      const balloon = 'dist/cloudballoon';
      const forest = 'dist/cloudforest';
      mkdirSync(balloon, { recursive: true });
      writeFileSync(balloon + '/index.html', '<script src="home.js"></script>');
      writeFileSync(balloon + '/home.js', ${JSON.stringify(reviewScript)});
      mkdirSync(forest, { recursive: true });
      writeFileSync(forest + '/home.js', ${JSON.stringify(reviewScript)});
      console.error('midway build failed after writing review output');
      process.exitCode = 1;`,
		probe: testSource(buildTitle),
		extraFiles: { "dist/robots.txt": "User-agent: *\nDisallow:\n" },
	});
	writeFixtureSiteRegistry(root, { includeAllSites: true });
	const env = readReviewBuildEnvironment();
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
		["scripts/run/site-test-suites.mjs", "integration"],
		{
			cwd: root,
			encoding: "utf8",
			env,
		},
	);
	assert.equal(run.status, 1, run.stdout + run.stderr);
	assert.match(run.stderr, MIDWAY_REVIEW_BUILD_FAILURE_PATTERN);
	assert.doesNotMatch(run.stdout, LEADING_SUBTEST_LINES_PATTERN);
	assert.deepEqual(distributionContents(root), before);
	const restored = check();
	assert.equal(restored.code, 0, restored.lines.join("\n"));
	assert.equal(restored.last, published.last);
});

it("reuses a prepared review build and refuses prepared publication output", () => {
	const press = "dist/shared/sound/press.js";
	for (const [query, expected] of [
		["", 1],
		["location.search", 0],
	]) {
		const run = runTests(["scripts/run/site-test-suites.mjs", "integration"], {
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
				[press]: `const SOUND_QUERY = new URLSearchParams(${query});`,
			},
		});
		assert.equal(run.status, expected, run.stdout + run.stderr);
		if (expected)
			assert.match(run.stderr, PREPARED_OUTPUT_IS_NOT_REVIEW_BUILD_PATTERN);
		else assert.match(run.stdout, EXACT_PASS_2_LINES_PATTERN);
	}
});

it("the all selector still runs the build suite when a unit test fails", () => {
	const run = runTests(["scripts/run/site-test-suites.mjs", "all"], {
		unitSource: testSource(unitTitle).replace(
			"() => {}",
			'() => { throw new Error("planted failure"); }',
		),
	});
	assert.equal(run.status, 1, run.stderr || run.stdout);
	assert.match(run.stdout, NOT_OK_DIGIT_UNIT_SUITE_PROBE_PATTERN);
	assert.match(run.stdout, OK_DIGIT_BUILD_SUITE_PROBE_PATTERN);
	assert.match(run.stdout, OK_DIGIT_INTEGRATION_SUITE_PROBE_PATTERN);
});

it("a failed build leaves only the all suite’s unit tests to run", () => {
	const files = { "prepare.mjs": "process.exitCode = 1;" };
	const all = runTests(["scripts/run/site-test-suites.mjs", "all"], {
		files,
	});
	assert.equal(all.status, 1, all.stderr + all.stdout);
	assert.match(all.stdout, EXACT_OK_DIGIT_UNIT_SUITE_PROBE_LINES_PATTERN);
	assert.doesNotMatch(all.stdout, SUITE_PROBE_SUBTEST_PATTERN);

	const build = runTests(["scripts/run/site-test-suites.mjs", "integration"], {
		files,
	});
	assert.equal(build.status, 1, build.stderr + build.stdout);
	assert.doesNotMatch(build.stdout, LEADING_SUBTEST_LINES_PATTERN);
});

it("report the exact nested site test files in TAP", () => {
	const nestedUnit = "tests/unit/probes/nested/units.test.mjs";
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
			["scripts/run/site-test-suites.mjs", "integration"],
			[buildProbe, integrationProbe],
		],
		[
			["scripts/run/site-test-suites.mjs", "all"],
			[buildProbe, integrationProbe, nestedUnit, unitProbe],
		],
	]) {
		const result = runTests(args, { files });
		assert.equal(result.status, 0, result.stderr + result.stdout);
		assertPaths(recordedFiles(result.stdout), expected);
	}
});

for (const hasPublishedBuild of [true, false]) {
	it(
		hasPublishedBuild
			? "the build suite preserves a plain distribution and its publication check"
			: "the build suite leaves distribution folders absent when no builds existed",
		() => {
			const delivered = products.map((product) => `dist/${product}`);
			const root = buildReviewFixture({
				prepare: `import { mkdirSync, writeFileSync } from 'node:fs';
        import { dirname } from 'node:path';
        const inventory = ${JSON.stringify(distributionInventory)};
        mkdirSync(dirname(inventory), { recursive: true });
        writeFileSync(inventory, 'review inventory');
        const review = process.env.SITE_STATE_ADDRESSES_ENABLED === '1';
        for (const folder of ${JSON.stringify(delivered)}) {
          mkdirSync(folder, { recursive: true });
          writeFileSync(folder + '/index.html', '<script src="home.js"></script>');
          writeFileSync(folder + '/home.js', review ? ${JSON.stringify(reviewScript)} : ${JSON.stringify(publishedScript)});
        }`,
				probe: `import { it } from 'node:test';
        import assert from 'node:assert/strict';
        import { readFileSync } from 'node:fs';
        it('the build test sees the review distribution', () => {
          assert.equal(readFileSync(${JSON.stringify(distributionInventory)}, 'utf8'), 'review inventory');
          for (const folder of ${JSON.stringify(delivered)}) {
            assert.equal(readFileSync(folder + '/home.js', 'utf8'), ${JSON.stringify(reviewScript)});
          }
        });`,
				hasPublishedBuild,
			});
			const env = readReviewBuildEnvironment();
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
				["scripts/run/site-test-suites.mjs", "integration"],
				{
					cwd: root,
					encoding: "utf8",
					env,
				},
			);
			assert.equal(run.status, 0, run.stdout + run.stderr);
			assert.match(run.stdout, REVIEW_BUILD_TEST_PASSED_PATTERN);
			assert.match(run.stdout, EXACT_PASS_1_LINES_PATTERN);
			const restored = distributionContents(root);
			const checked = hasPublishedBuild ? check() : null;
			assert.deepEqual(
				{ after: restored, checkExit: checked?.code ?? null },
				{ after: before, checkExit: hasPublishedBuild ? 0 : null },
			);
		},
	);
}
