// Differences include ancestry and text, even when two files list the same elements in the same order.
import { after, describe, it } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, rmSync } from "node:fs";
import { basename, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { reportFixture } from "../../../../shared/testing/fixtures/report-fixture.mjs";
import {
	buildCheckFixtureTree,
	stopFixtureTrees,
} from "../../../../shared/testing/fixtures/check-tree.mjs";

const MIXED_TREE_COMPARISON_SUMMARY_PATTERN =
	/4 pages checked, 1 changed, 1 new, 1 gone, 3 listed/;
const TWO_NODE_DIFFERENCES_PATTERN = /2 nodes before, 2 after, 2 differences/;
const CHANGED_PAGE_COMPARISON_SUMMARY_PATTERN =
	/2 pages checked, 1 changed, 0 new, 0 gone, 1 listed/;
const OUTPUT_MUST_BE_IN_REPORTS_ADDRESSES_PATTERN =
	/output must be in reports\/addresses/;
const NODE_COMPARISON_DIFFERENCES_PATTERN =
	/node 1[\s\S]*"id","a"[\s\S]*"id","b"[\s\S]*node 2[\s\S]*"one"[\s\S]*"two"/;

const changedPages = fileURLToPath(
	new URL(
		"../../../../report/changed-pages/changed-pages.mjs",
		import.meta.url,
	),
);
const site = fileURLToPath(new URL("../../../../../", import.meta.url));
const tool = fileURLToPath(
	new URL(
		"../../../../shared/build-comparison/compare-trees.mjs",
		import.meta.url,
	),
);
const compare = (left, right) => {
	const root = buildCheckFixtureTree({
		"left.html": left,
		"right.html": right,
	});
	return spawnSync(
		process.execPath,
		[tool, join(root, "left.html"), join(root, "right.html")],
		{ encoding: "utf8" },
	);
};

describe("same tree", () => {
	after(stopFixtureTrees);
	it("prints the changed attribute and text in document order", () => {
		const run = compare('<p id="a">one</p>', '<p id="b">two</p>');
		assert.equal(run.status, 1);
		assert.match(run.stdout, NODE_COMPARISON_DIFFERENCES_PATTERN);
		assert.match(run.stdout, TWO_NODE_DIFFERENCES_PATTERN);
	});
	it("confines both address list commands to the addresses report kind", (t) => {
		const before = buildCheckFixtureTree({
			"src/fixture/pages.json": "{}",
			"dist/fixture/index.html": "<p>Before</p>",
		});
		const candidate = buildCheckFixtureTree({
			"src/fixture/pages.json": "{}",
			"dist/fixture/index.html": "<p>After</p>",
		});
		const name = `address-probe-${basename(candidate)}.txt`;
		for (const command of [changedPages, tool]) {
			const expected = join(site, "reports/addresses", name);
			t.after(() => rmSync(expected, { force: true }));
			const run = (output) =>
				spawnSync(
					process.execPath,
					[
						command,
						"fixture",
						`--against=${before}`,
						`--root=${candidate}`,
						`--list=${output}`,
					],
					{ cwd: site, encoding: "utf8" },
				);
			const accepted = run(`reports/addresses/${name}`);
			assert.equal(accepted.status, 0, accepted.stderr);
			assert.equal(readFileSync(expected, "utf8"), "fixture/index.html\n");
			rmSync(expected);
			for (const output of [
				`reports/${name}`,
				`${["test", "results"].join("-")}/${name}`,
				join(candidate, name),
			]) {
				const file = resolve(site, output);
				t.after(() => rmSync(file, { force: true }));
				const refused = run(output);
				assert.equal(
					refused.status,
					2,
					`${command}\n${refused.stdout}${refused.stderr}`,
				);
				assert.match(
					refused.stderr,
					OUTPUT_MUST_BE_IN_REPORTS_ADDRESSES_PATTERN,
				);
				assert.ok(!existsSync(file), file);
			}
		}
	});

	it("finds a moved child even when the node order stays the same", () => {
		assert.equal(compare("<div><br></div>", "<div></div><br>").status, 1);
	});
	it("accepts reordered attributes and equivalent entity spellings", () => {
		assert.equal(
			compare('<p a="1" b="2">&amp;</p>', '<p b="2" a="1">&#38;</p>').status,
			0,
		);
	});
	it("writes sorted, runner-ready paths for changed, new and gone pages, including whole sites", (t) => {
		const before = buildCheckFixtureTree({
			"dist/a/same.html": '<p a="1" b="2">&amp;</p>',
			"dist/a/changed.html": "<p><br></p>",
			"dist/old/index.html": "<p>gone</p>",
		});
		const candidate = buildCheckFixtureTree({
			"dist/a/same.html": '<!--same--><p b="2" a="1">&#38;</p>',
			"dist/a/changed.html": "<p></p><br>",
			"dist/new/index.html": "<p>added</p>",
			"dist/new/style.css": "*{}",
		});
		const output = join(reportFixture(t, "addresses"), "changed.txt");
		const list = (against, product = "all") => {
			return spawnSync(
				process.execPath,
				[
					tool,
					product,
					`--against=${against}`,
					`--root=${candidate}`,
					`--list=${output}`,
				],
				{ encoding: "utf8" },
			);
		};
		const run = list(before);
		assert.equal(run.status, 0, run.stderr);
		assert.match(run.stdout, MIXED_TREE_COMPARISON_SUMMARY_PATTERN);
		assert.equal(
			readFileSync(output, "utf8"),
			"a/changed.html\nnew/index.html\nold/index.html\n",
		);
		assert.equal(list(before, "a").status, 0);
		assert.equal(readFileSync(output, "utf8"), "a/changed.html\n");
		assert.equal(list(candidate).status, 0);
		assert.equal(readFileSync(output, "utf8"), "");
	});
	it("leaves the list absent if the reference has no built pages", (t) => {
		const output = join(reportFixture(t, "addresses"), "changed.txt");
		const run = spawnSync(process.execPath, [
			tool,
			`--against=${buildCheckFixtureTree()}`,
			`--list=${output}`,
		]);
		assert.equal(run.status, 2);
		assert.equal(existsSync(output), false);
	});
	it("compares each build when two sites contain the same relative HTML path", (t) => {
		const before = buildCheckFixtureTree({
			"dist/a/index.html": "before",
			"dist/b/index.html": "stable",
		});
		const candidate = buildCheckFixtureTree({
			"dist/a/index.html": "after",
			"dist/b/index.html": "stable",
		});
		const output = join(reportFixture(t, "addresses"), "changed.txt");
		const run = spawnSync(
			process.execPath,
			[tool, `--against=${before}`, `--root=${candidate}`, `--list=${output}`],
			{ encoding: "utf8" },
		);
		assert.equal(run.status, 0, run.stderr);
		assert.match(run.stdout, CHANGED_PAGE_COMPARISON_SUMMARY_PATTERN);
		assert.equal(readFileSync(output, "utf8"), "a/index.html\n");
	});
});
