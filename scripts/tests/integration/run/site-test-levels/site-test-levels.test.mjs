// The site command groups, their runtime and the acceptance plan print runnable paths.
import {
	buildFixtureGit,
	buildFixtureGitEnvironment,
} from "../../../../shared/testing/fixtures/git-fixture.mjs";
import { buildTestScratch } from "../../../../shared/testing/test-scratch.mjs";
import {
	olderNodePreload,
	bindNodeVersionRefusal,
} from "../../../../shared/testing/fixtures/node-version-refusal.mjs";
import { execFileSync } from "node:child_process";
import { reportFixture } from "../../../../shared/testing/fixtures/report-fixture.mjs";
import { roots } from "../../../../shared/testing/roots.mjs";
import { dirname } from "node:path";
import { describe } from "node:test";
import { writeFileSync } from "node:fs";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync } from "node:fs";
import { join } from "node:path";
import { after, it } from "node:test";
import { fileURLToPath } from "node:url";
import {
	buildOfflineNpmEnvironment,
	stopFixtureTrees,
} from "../../../../shared/testing/fixtures/check-tree.mjs";

import { site as repository } from "../site-test-suites/fixtures/package-test-suites-fixture.mjs";

const NO_BUILT_HTML_PREPARED_CASE_INSENSITIVE_PATTERN =
	/no built HTML.+prepared/i;
const EXACT_USAGE_NPM_TEST_UNIT_FULL_LINES_PATTERN =
	/^usage: npm test -- unit\|full$/m;
const TEST_REPORT_DOCUMENTATION_PATTERN =
	/^\| `reports\/tests\/` \| Full test gate transcript\./m;
const ACCEPTANCE_REPORT_DOCUMENTATION_PATTERN =
	/^\| `reports\/acceptance\/` \| One transcript per acceptance run/m;
const LEADING_USAGE_BOUNDARY_CHANGE_LINES_PATTERN = /^usage:.*\bchange\b/m;
const ADDRESS_SELECTION_USAGE_PATTERN =
	/^built-addresses: choose all or one of /m;
const MISSING_REFERENCE_BUILD_PATTERN = /reference.+no built HTML.+prepared/i;
const CLOUDBALLOON_CLOUDFOREST_CLOUDSOUP_CLOUDSUNSET_PATTERN =
	/cloudballoon.*cloudforest.*cloudsoup.*cloudsunset/s;

after(stopFixtureTrees);

describe("site command groups", () => {
	const testsGuide = new URL("docs/development/tests.md", repository);
	const run = (executable, ...args) =>
		spawnSync(executable, args, { cwd: repository, encoding: "utf8" });

	it("gives current destinations for the check, test and acceptance transcripts", () => {
		const testing = readFileSync(testsGuide, "utf8");
		assert.match(testing, TEST_REPORT_DOCUMENTATION_PATTERN);
		assert.match(testing, ACCEPTANCE_REPORT_DOCUMENTATION_PATTERN);
	});

	it("sends saved address lists and their browser readers to the same reports", () => {
		const lines = readFileSync(testsGuide, "utf8").split("\n");
		for (const [writer, name] of [
			[
				"scripts/shared/build-comparison/compare-trees.mjs",
				"soup-tree-changes",
			],
			["scripts/report/changed-pages/changed-pages.mjs", "changed-cloudsoup"],
		]) {
			const path = `reports/addresses/${name}.txt`;
			assert.deepEqual(
				lines.filter(
					(line) =>
						line.startsWith(`node ${writer} `) && line.includes("--list="),
				),
				[`node ${writer} cloudsoup --against="$REFERENCE" --list=${path}`],
			);
			assert.ok(
				lines.some(
					(line) =>
						line.startsWith(
							"node tests/browser/shared/support/frames/run.mjs",
						) && line.endsWith(`--only=${path}`),
				),
				path,
			);
		}
	});

	it("the grouped selectors list their accepted arguments on refusal", () => {
		for (const [name, choices] of [
			[
				[process.execPath, "scripts/build/product/product.mjs"],
				new RegExp(CLOUDBALLOON_CLOUDFOREST_CLOUDSOUP_CLOUDSUNSET_PATTERN),
			],
			[
				["npm", "test", "--"],
				new RegExp(EXACT_USAGE_NPM_TEST_UNIT_FULL_LINES_PATTERN),
			],
		]) {
			const result = run(...name, "absent");
			assert.notEqual(result.status, 0);
			assert.match(result.stderr, choices);
			if (name[0] === "npm")
				assert.doesNotMatch(
					result.stderr,
					LEADING_USAGE_BOUNDARY_CHANGE_LINES_PATTERN,
				);
		}
	});
});

describe("site command runtime", () => {
	const addressesArgs = [
		"tests/browser/shared/support/addresses/run.mjs",
		"all",
		"--list-all",
	];

	for (const args of [
		["scripts/run/site-test-suites/site-test-suites.mjs", "unit", "--unknown"],
		["scripts/run/site-acceptance/site-acceptance.mjs", "all", "--dry-run"],
		addressesArgs,
	]) {
		bindNodeVersionRefusal(args);
	}

	it("the address refusal probe uses options the address runner accepts", () => {
		const result = spawnSync(process.execPath, [...addressesArgs, "extra"], {
			cwd: repository,
			encoding: "utf8",
		});

		assert.equal(result.status, 2, result.stderr);
		assert.match(result.stderr, ADDRESS_SELECTION_USAGE_PATTERN);
	});
	it("the unit test level refuses Node 20 before doing work", () => {
		const { NODE_TEST_CONTEXT: _nodeTestContext, ...env } = {
			...process.env,
			NODE_OPTIONS: `--import=${olderNodePreload}`,
		};
		const run = spawnSync("npm", ["test", "--silent", "--", "unit"], {
			cwd: repository,
			encoding: "utf8",
			env: buildOfflineNpmEnvironment(env),
		});
		assert.equal(run.stderr, "CTales requires Node.js 24 (found 20.20.2).\n");
		assert.equal(run.stdout, "");
		assert.equal(run.status, 1);
	});
});

it("the acceptance plan prints runnable paths for all four planned steps", () => {
	const root = fileURLToPath(repository);
	const result = spawnSync(
		process.execPath,
		[
			join(root, "scripts/run/site-acceptance/site-acceptance.mjs"),
			"cloudsunset",
			"--dry-run",
		],
		{ cwd: root, encoding: "utf8" },
	);
	assert.equal(result.status, 0, result.stderr + result.stdout);
	const steps = [
		...result.stdout.matchAll(
			/^cloudsunset (unit|shared|checks|addresses): node (.+)$/gm,
		),
	];
	assert.deepEqual(
		steps.map(([, name]) => name),
		["unit", "shared", "checks", "addresses"],
	);
	const paths = steps.flatMap(([, , args]) =>
		args.split(" ").filter((arg) => arg.endsWith(".mjs")),
	);
	assert.ok(paths.length >= 4);
	assert.deepEqual(
		paths.filter((path) => !existsSync(join(root, path))),
		[],
	);
});

{
	const SCRIPT = fileURLToPath(
		new URL("scripts/report/changed-pages/changed-pages.mjs", repository),
	);
	const write = (root, path, bytes) => {
		const file = join(root, path);
		mkdirSync(dirname(file), { recursive: true });
		writeFileSync(file, bytes);
	};
	it("every comparison uses a prepared reference and refuses a source-only revision", (t) => {
		const root = buildTestScratch("unbuilt-reference-");
		t.after(() => rmSync(root, { recursive: true, force: true }));
		const site = "cloudsoup";
		const productPage = `${site}/index.html`;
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
		write(root, `dist/${productPage}`, "<p>Before</p>");
		git("add", ".");
		const built = git("write-tree").trim();
		write(root, `dist/${productPage}`, "<p>After</p>");
		const output = join(reportFixture(t, "addresses"), "changed.txt");
		const base = new URL("../../../../../", import.meta.url);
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
				[`--list=${output}`],
				0,
			],
		]) {
			const run = (reference) =>
				spawnSync(
					process.execPath,
					[file, site, `--root=${root}`, `--against=${reference}`, ...args],
					{ encoding: "utf8" },
				);
			const unbuilt = run(source);
			assert.equal(unbuilt.status, 2, unbuilt.stdout + unbuilt.stderr);
			assert.match(unbuilt.stderr, MISSING_REFERENCE_BUILD_PATTERN);
			const compared = run(built);
			assert.equal(compared.status, exit, compared.stdout + compared.stderr);
		}
		assert.throws(
			() => roots(site, [`--root=${root}`, `--against=${source}`]),
			NO_BUILT_HTML_PREPARED_CASE_INSENSITIVE_PATTERN,
		);
		const opened = roots(site, [`--root=${root}`, `--against=${built}`]);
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
