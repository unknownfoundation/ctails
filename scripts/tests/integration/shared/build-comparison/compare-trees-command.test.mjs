import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { after as afterTests, it } from "node:test";
import { fileURLToPath } from "node:url";
import {
	buildCheckFixtureTree,
	stopFixtureTrees,
} from "../../../../shared/testing/fixtures/check-tree.mjs";
import { reportFixture } from "../../../../shared/testing/fixtures/report-fixture.mjs";

const TRAILING_0_DIFFERENCES_NEWLINE_PATTERN = /0 differences\n$/;
const TREE_TEXT_DIFFERENCE_PATTERN =
	/node 2\n {2}left .*"Exact"\]\n {2}right .*"Changed"\]\n/;
const TRAILING_1_DIFFERENCES_NEWLINE_PATTERN = /1 differences\n$/;
const SAME_TREE_EXPECTED_SITE_ALL_AGAINST_PATTERN =
	/same-tree: expected \[site\|all\] --against=/;

afterTests(stopFixtureTrees);

const command = fileURLToPath(
	new URL(
		"../../../../shared/build-comparison/compare-trees.mjs",
		import.meta.url,
	),
);

const run = (...args) =>
	spawnSync(process.execPath, [command, ...args], { encoding: "utf8" });

it("compares two HTML files and reports the node that differs", () => {
	const root = buildCheckFixtureTree({
		"left.html": '<main id="first" class="view"><!-- Source -->Exact</main>',
		"same.html": '<main class="view" id="first">Exact</main>',
		"changed.html": '<main id="first" class="view">Changed</main>',
	});
	const exact = run(join(root, "left.html"), join(root, "same.html"));
	assert.equal(exact.status, 0, exact.stderr);
	assert.match(exact.stdout, TRAILING_0_DIFFERENCES_NEWLINE_PATTERN);
	const changed = run(join(root, "left.html"), join(root, "changed.html"));
	assert.equal(changed.status, 1, changed.stderr);
	assert.match(changed.stdout, TREE_TEXT_DIFFERENCE_PATTERN);
	assert.match(changed.stdout, TRAILING_1_DIFFERENCES_NEWLINE_PATTERN);
	const refused = run(join(root, "left.html"));
	assert.equal(refused.status, 2);
	assert.equal(refused.stderr, "same-tree: expected two HTML files\n");
});

it("lists changed pages with product folders and replaces the previous list", (t) => {
	const before = buildCheckFixtureTree({
		"dist/first/index.html": "<p>Before</p>",
		"dist/second/index.html": "<p>Before</p>",
	});
	const after = buildCheckFixtureTree({
		"dist/first/index.html": "<p>After</p>",
		"dist/second/index.html": "<p>After</p>",
	});
	const target = join(reportFixture(t, "addresses"), "different.txt");
	writeFileSync(target, "previous report\n");
	const compared = run(
		"all",
		`--against=${before}`,
		`--root=${after}`,
		`--list=${target}`,
	);
	assert.equal(compared.status, 0, compared.stderr);
	assert.equal(
		compared.stdout,
		"same-tree: 2 pages checked, 2 changed, 0 new, 0 gone, 2 listed\n",
	);
	assert.equal(
		readFileSync(target, "utf8"),
		"first/index.html\nsecond/index.html\n",
	);
	const invalid = run("all", `--list=${target}`);
	assert.equal(invalid.status, 2);
	assert.match(invalid.stderr, SAME_TREE_EXPECTED_SITE_ALL_AGAINST_PATTERN);
});
