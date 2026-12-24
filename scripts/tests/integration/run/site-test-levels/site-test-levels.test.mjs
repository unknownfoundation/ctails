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
import { execFileSync, spawnSync } from "node:child_process";
import { reportFixture } from "../../../../shared/testing/fixtures/report-fixture.mjs";
import { roots } from "../../../../shared/testing/roots.mjs";
import { dirname, join } from "node:path";
import { describe, after, it } from "node:test";
import {
	writeFileSync,
	existsSync,
	mkdirSync,
	readFileSync,
	rmSync,
} from "node:fs";
import assert from "node:assert/strict";
import { fileURLToPath } from "node:url";
import {
	buildOfflineNpmEnvironment,
	stopFixtureTrees,
} from "../../../../shared/testing/fixtures/check-tree.mjs";
import { site as repository } from "../site-test-suites/fixtures/package-test-suites-fixture.mjs";

const NO_BUILT_HTML_PREPARED_CASE_INSENSITIVE_PATTERN =
	/no built HTML.+prepared/i;

const TEST_USAGE_PATTERN =
	/^usage: npm test -- unit\|integration\|all \[<site\|shared>\]$/m;

const LEADING_USAGE_BOUNDARY_CHANGE_LINES_PATTERN = /^usage:.*\bchange\b/m;

const MISSING_REFERENCE_BUILD_PATTERN = /reference.+no built HTML.+prepared/i;

const CLOUDBALLOON_CLOUDFOREST_CLOUDSOUP_CLOUDSUNSET_PATTERN =
	/cloudballoon.*cloudforest.*cloudsoup.*cloudsunset/s;

after(stopFixtureTrees);

describe("site command groups", () => {
	const run = (executable, ...args) =>
		spawnSync(executable, args, { cwd: repository, encoding: "utf8" });

	it("the grouped selectors list their accepted arguments on refusal", () => {
		for (const [name, choices] of [
			[
				[process.execPath, "scripts/build/product/product.mjs"],
				new RegExp(CLOUDBALLOON_CLOUDFOREST_CLOUDSOUP_CLOUDSUNSET_PATTERN),
			],
			[["npm", "test", "--"], TEST_USAGE_PATTERN],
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
	for (const args of [
		["scripts/run/site-test-suites.mjs", "unit", "--unknown"],
		["scripts/run/site-acceptance.mjs", "all", "--dry-run"],
	]) {
		bindNodeVersionRefusal(args);
	}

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
		[join(root, "scripts/run/site-acceptance.mjs"), "cloudsunset", "--dry-run"],
		{ cwd: root, encoding: "utf8" },
	);
	assert.equal(result.status, 0, result.stderr + result.stdout);
	const steps = [
		...result.stdout.matchAll(
			/^cloudsunset (unit|shared|checks|browser): node (.+)$/gm,
		),
	];
	assert.deepEqual(
		steps.map(([, name]) => name),
		["unit", "shared", "checks", "browser"],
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
		for (const [file, args, exit] of [[SCRIPT, [`--list=${output}`], 0]]) {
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
