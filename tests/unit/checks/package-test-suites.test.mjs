// Probe npm's test entry points with one file from each suite.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import {
	cpSync,
	existsSync,
	mkdirSync,
	readdirSync,
	readFileSync,
	rmSync,
	symlinkSync,
} from "node:fs";
import { join } from "node:path";
import { after, it } from "node:test";
import { fileURLToPath } from "node:url";
import {
	parseScript,
	scriptNodes,
} from "../../../scripts/check/script/program.mjs";
import { copySourceFiles, makeTree, removeTrees, runCheck } from "./tree.mjs";
import { writeFixtureSiteRegistry } from "../../lib/site-registry.mjs";

const manifest = JSON.parse(
	readFileSync(new URL("../../../package.json", import.meta.url), "utf8"),
);
const levelsPath = new URL("../../../scripts/test/levels.mjs", import.meta.url);
const runnerPath = new URL("../../../scripts/test/suites.mjs", import.meta.url);
const runner = readFileSync(runnerPath, "utf8");
const browserRunnerPath = new URL(
	"../../../scripts/test/browser.mjs",
	import.meta.url,
);
const browserRunner = readFileSync(browserRunnerPath, "utf8");
const gitRunner = readFileSync(
	new URL("../../../scripts/test/git.mjs", import.meta.url),
	"utf8",
);
const nodeVersionPath = "scripts/build/node-version.mjs";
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
const gitProbe = "tests/git/nested/probe.test.mjs";

after(removeTrees);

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
	const root = makeTree({
		"package.json": {
			...manifest,
			scripts: { ...manifest.scripts, build: "node prepare.mjs" },
		},
		"prepare.mjs":
			'import { writeFileSync } from "node:fs"; writeFileSync("prepared", "");',
		"scripts/test/suites.mjs": runner,
		"scripts/test/levels.mjs": readFileSync(levelsPath, "utf8"),
		"scripts/build/review-addresses.mjs": readFileSync(
			new URL("scripts/build/review-addresses.mjs", site),
			"utf8",
		),
		"scripts/test/browser.mjs": browserRunner,
		"scripts/test/browser-inventory.json": {
			look: { tests: 1, files: ["tests/look/probe.test.mjs"] },
			table: {
				tests: 2,
				files: [
					"tests/table/cloudforest.test.mjs",
					"tests/table/nested/setup.test.mjs",
				],
			},
		},
		"scripts/test/git.mjs": gitRunner,
		[nodeVersionPath]: readFileSync(new URL(nodeVersionPath, site), "utf8"),
		"tests/lib/browser.mjs": readFileSync(
			new URL("../../lib/browser.mjs", import.meta.url),
			"utf8",
		),
		"tests/lib/score.mjs": readFileSync(
			new URL("../../lib/score.mjs", import.meta.url),
			"utf8",
		),
		"data/cloudsunset/register/index.json": { checkedOn: "2000-01-01" },
		[unitProbe]: unitSource,
		[buildProbe]: preparedTest(buildTitle),
		[integrationProbe]: preparedTest(integrationTitle),
		"tests/integration/probes/nested/fixture.mjs": testSource(
			"integration helper probe",
		),
		[gitProbe]: testSource("git suite probe"),
		"tests/look/probe.test.mjs": testSource("look suite probe"),
		"tests/table/cloudforest.test.mjs": testSource("table suite probe").replace(
			"() => {}",
			tableFails
				? '() => { throw new Error("planted startup failure"); }'
				: '() => { if (!globalThis.WebSocket) throw new Error("WebSocket is missing"); }',
		),
		"tests/table/nested/setup.test.mjs": testSource("nested table suite probe"),
		"tests/addresses/run.mjs": [
			'import assert from "node:assert/strict";',
			"assert.ok(globalThis.WebSocket);",
			'assert.deepEqual(process.argv.slice(2), ["all"]);',
			'console.log("built address suite probe");',
		].join("\n"),
		...files,
	});
	copySourceFiles(root);
	const git = (...args) => {
		const result = spawnSync("git", args, { cwd: root, encoding: "utf8" });
		assert.equal(result.status, 0, result.stderr);
	};
	if (tracked.length) {
		git("init", "-q");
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
	return spawnSync(entry === "test" ? "npm" : process.execPath, args, {
		cwd: root,
		encoding: "utf8",
		env,
	});
}

function recordedFiles(stdout) {
	return [...stdout.matchAll(/^# ran (tests\/.+)$/gm)].map(([, path]) => path);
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
		"scripts/build/parts.mjs",
		"scripts/build/review-addresses.mjs",
		nodeVersionPath,
		"scripts/test/build-freshness.mjs",
		"scripts/test/report-run.mjs",
		"scripts/test/suites.mjs",
		"scripts/test/browser-inventory.json",
	];
	const sources = Object.fromEntries(
		paths.map((path) => [path, readFileSync(new URL(path, site), "utf8")]),
	);
	const root = makeTree({
		...sources,
		"scripts/test/accept.mjs": acceptSource,
		"src/cloudsoup/pages/config.mjs": {},
		...Object.fromEntries(soupFiles.map((path) => [path, testSource(path)])),
		"tests/unit/shared/reading.test.mjs": testSource("shared reading"),
		"tests/unit/cloudsunset/nested/register.test.mjs":
			testSource("Sunset register"),
	});
	copySourceFiles(root);
	mkdirSync(join(root, "tests"), { recursive: true });
	for (const path of ["tests/addresses", "tests/lib"]) {
		symlinkSync(fileURLToPath(new URL(path, site)), join(root, path), "dir");
	}
	return spawnSync(
		process.execPath,
		["scripts/test/accept.mjs", "cloudsoup", "--dry-run", "--skip-browser"],
		{ cwd: root, encoding: "utf8" },
	);
}

function assertPaths(actual, expected) {
	const missing = expected.filter((path) => !actual.includes(path));
	const repeated = actual.filter(
		(path, index) => actual.indexOf(path) !== index,
	);
	const unexpected = actual.filter((path) => !expected.includes(path));
	assert.deepEqual(
		{ missing, repeated, unexpected },
		{ missing: [], repeated: [], unexpected: [] },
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
				: ["scripts/test/suites.mjs", script],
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
			const root = makeTree({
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
						`src/${product}/pages.json`,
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
			cpSync(new URL("scripts/", site), join(root, "scripts"), {
				recursive: true,
			});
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
				["scripts/test/suites.mjs", "build"],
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
	const root = makeTree({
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
				`src/${product}/pages.json`,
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
	cpSync(new URL("scripts/", site), join(root, "scripts"), { recursive: true });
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
		["scripts/test/suites.mjs", "build"],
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
		const run = runTests(["scripts/test/suites.mjs", "build"], {
			prepared: true,
			files: {
				prepared: "",
				"scripts/build/sound.mjs": readFileSync(
					new URL("scripts/build/sound.mjs", site),
					"utf8",
				),
				"scripts/build/bundle-settings.mjs": readFileSync(
					new URL("scripts/build/bundle-settings.mjs", site),
					"utf8",
				),
				"scripts/build/browser-bundle.mjs": readFileSync(
					new URL("scripts/build/browser-bundle.mjs", site),
					"utf8",
				),
				"scripts/build/module-syntax.mjs": readFileSync(
					new URL("scripts/build/module-syntax.mjs", site),
					"utf8",
				),
				"scripts/build/module-bindings.mjs": readFileSync(
					new URL("scripts/build/module-bindings.mjs", site),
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
	const run = runTests(["scripts/test/suites.mjs", "all"], {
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
	const all = runTests(["scripts/test/suites.mjs", "all"], { files });
	assert.equal(all.status, 1, all.stderr + all.stdout);
	assert.match(all.stdout, /^ok \d+ - unit suite probe$/m);
	assert.doesNotMatch(
		all.stdout,
		/^# Subtest: (?:build|integration) suite probe$/m,
	);

	const build = runTests(["scripts/test/suites.mjs", "build"], { files });
	assert.equal(build.status, 1, build.stderr + build.stdout);
	assert.doesNotMatch(build.stdout, /^# Subtest:/m);
});

it("N011, N24.02 and N24.05 report the exact nested unit, build and Git test files in TAP", () => {
	const nestedUnit = "tests/unit/probes/nested/units.test.mjs";
	const files = {
		[unitProbe]: recordFile(testSource(unitTitle)),
		[nestedUnit]: recordFile(testSource("nested unit probe")),
		[buildProbe]: recordFile(preparedTest(buildTitle)),
		[integrationProbe]: recordFile(preparedTest(integrationTitle)),
		[gitProbe]: recordFile(testSource("git suite probe")),
		"tests/git/nested/test-decoy.mjs": recordFile(testSource("Git helper")),
	};
	for (const [args, expected] of [
		[
			["test", "--", "unit"],
			[nestedUnit, unitProbe],
		],
		[
			["scripts/test/suites.mjs", "build"],
			[buildProbe, integrationProbe],
		],
		[
			["scripts/test/suites.mjs", "all"],
			[buildProbe, integrationProbe, nestedUnit, unitProbe],
		],
		[["scripts/test/git.mjs"], [gitProbe]],
	]) {
		const result = runTests(args, { files });
		assert.equal(result.status, 0, result.stderr + result.stdout);
		assertPaths(recordedFiles(result.stdout), expected);
	}
});

it("N011 refuses a removed file when it leaves a required suite empty", () => {
	for (const [args, path, folder, suffix] of [
		[
			["scripts/test/suites.mjs", "all"],
			buildProbe,
			"tests/unit",
			".build.mjs",
		],
		[["scripts/test/git.mjs"], gitProbe, "tests/git", ".test.mjs"],
	]) {
		const result = runTests(args, { remove: path });
		assert.equal(result.status, 1, result.stdout + result.stderr);
		assert.ok(
			result.stderr.includes(folder + ": no " + suffix + " files selected"),
			result.stderr,
		);
	}
});

it("SC.02 a missing indexed unit test fails the ordinary suite and names the file", () => {
	const path = "tests/unit/cloudsunset/calendar-parameter.test.mjs";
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

it("SC.02 the build suite names an indexed integration test that is missing", () => {
	const path = "tests/integration/probes/missing.test.mjs";
	const result = runTests(["scripts/test/suites.mjs", "build"], {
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
	const source = readFileSync(new URL("scripts/test/accept.mjs", site), "utf8");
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

	const functionNode = [...scriptNodes(parseScript(source, "accept.mjs"))].find(
		({ node }) =>
			node.type === "FunctionDeclaration" &&
			node.id.name === "requiredTestFiles",
	).node;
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

	const relative = [...scriptNodes(functionNode)].find(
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
	const clean = runTests(["scripts/test/browser.mjs", "all"]);
	assert.equal(clean.status, 0, clean.stderr || clean.stdout);
	assert.match(clean.stdout, /ok \d+ - look suite probe/);
	assert.match(clean.stdout, /ok \d+ - table suite probe/);
	assert.match(clean.stdout, /ok \d+ - nested table suite probe/);
	assert.equal(clean.stdout.split("built address suite probe").length - 1, 1);
	const failure = runTests(["scripts/test/browser.mjs", "all"], {
		tableFails: true,
	});
	assert.equal(failure.status, 1, failure.stderr || failure.stdout);
	assert.match(failure.stdout, /ok \d+ - look suite probe/);
	assert.match(failure.stdout, /not ok \d+ - table suite probe/);
	assert.match(failure.stdout, /built address suite probe/);
});

it("reports a missing Chrome executable once before starting the browser suites", () => {
	const run = runTests(["scripts/test/browser.mjs", "all"], {
		chrome: "/unavailable-ctales-browser",
	});
	assert.equal(run.status, 2, run.stderr || run.stdout);
	assert.equal(run.stderr.match(/CHROME is not an executable/g)?.length, 1);
	assert.doesNotMatch(run.stdout, /Subtest:|built address suite probe/);
});
