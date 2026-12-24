import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { after as afterTests, it } from "node:test";
import { fileURLToPath } from "node:url";
import {
	buildCheckFixtureTree,
	stopFixtureTrees,
} from "../../../../shared/testing/fixtures/check-tree.mjs";

const DIFFERS_2_FIRST_INDEX_HTML_AT_BYTE_1_PATTERN =
	/DIFFERS {2}first\/index\.html at byte 1:/;
const TWO_DIFFERENT_PAGE_SUMMARY_PATTERN =
	/3 files compared: 1 same, 0 same as text, 2 differ; 0 added, 0 gone/;
const AS_TEXT_2_FIRST_INDEX_HTML_PATTERN = /as text {2}first\/index\.html/;
const AS_TEXT_2_FIRST_VIEW_JS_PATTERN = /as text {2}first\/view\.js/;
const EQUIVALENT_PAGE_SUMMARY_PATTERN =
	/3 files compared: 1 same, 2 same as text, 0 differ; 0 added, 0 gone/;
const MIXED_PAGE_COMPARISON_SUMMARY_PATTERN =
	/3 files compared: 1 same, 1 same as text, 1 differ; 0 added, 0 gone/;

afterTests(stopFixtureTrees);

it("compares all delivered products by bytes or by normalized text", () => {
	const command = fileURLToPath(
		new URL(
			"../../../../shared/build-comparison/compare-pages.mjs",
			import.meta.url,
		),
	);
	const before = buildCheckFixtureTree({
		"dist/first/index.html":
			'<!-- old --><main data-generated="before"><p>OldLong Old</p>\n</main>',
		"dist/first/view.js": 'const source = "https://example.test/"; // old',
		"dist/second/index.html": "<p>Other product</p>",
	});
	const after = buildCheckFixtureTree({
		"dist/first/index.html":
			'<main data-generated="after"><p>NewShort New</p></main>',
		"dist/first/view.js": 'const source = "https://example.test/";',
		"dist/second/index.html": "<p>Other product</p>",
		"renames.json": [
			["Old", "New"],
			["OldLong", "NewShort"],
		],
	});
	const run = (...modes) =>
		spawnSync(
			process.execPath,
			[command, "all", `--against=${before}`, `--root=${after}`, ...modes],
			{ encoding: "utf8" },
		);
	const strict = run("--strict");
	assert.equal(strict.status, 1, strict.stderr);
	assert.match(strict.stdout, DIFFERS_2_FIRST_INDEX_HTML_AT_BYTE_1_PATTERN);
	assert.match(strict.stdout, TWO_DIFFERENT_PAGE_SUMMARY_PATTERN);
	const normalized = run(
		"--text",
		`--rename=${join(after, "renames.json")}`,
		"--drop=data-generated",
	);
	assert.equal(normalized.status, 0, normalized.stderr);
	assert.match(normalized.stdout, AS_TEXT_2_FIRST_INDEX_HTML_PATTERN);
	assert.match(normalized.stdout, AS_TEXT_2_FIRST_VIEW_JS_PATTERN);
	assert.match(normalized.stdout, EQUIVALENT_PAGE_SUMMARY_PATTERN);
	const conflict = run("--strict", "--text");
	assert.equal(conflict.status, 2);
	assert.equal(
		conflict.stderr,
		"pages: Choose either strict byte comparison or text comparison\n",
	);
	writeFileSync(
		join(after, "dist/first/view.js"),
		'const source = "https://example.test/other";',
	);
	const changedUrl = run(
		"--text",
		`--rename=${join(after, "renames.json")}`,
		"--drop=data-generated",
	);
	assert.equal(changedUrl.status, 1, changedUrl.stderr);
	assert.match(changedUrl.stdout, MIXED_PAGE_COMPARISON_SUMMARY_PATTERN);
});
