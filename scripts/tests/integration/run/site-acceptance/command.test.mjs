// The acceptance command plans its products, lanes and browser step before it runs anything.

import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { join } from "node:path";
import { after, before, it } from "node:test";
import { calculateTextOrder } from "../../../../shared/repository/calculate-text-order.mjs";
import {
	buildCheckFixtureTree,
	stopFixtureTrees,
} from "../../../../shared/testing/fixtures/check-tree.mjs";
import {
	copyFixtureFiles,
	copySourceTree,
} from "../../../../shared/testing/roots.mjs";
const SUNSET_UNIT_TEST_COMMAND_PATTERN =
	/^cloudsunset unit: node --test --test-reporter=tap --test-concurrency=\d+ tests\/unit\/cloudsunset\//;

const SUNSET_SHARED_TEST_COMMAND_PATTERN =
	/^cloudsunset shared: node --test --test-reporter=tap --test-concurrency=\d+ tests\/unit\/shared\//;

const SHARED_PATTERN = / shared: /;

const LEADING_USAGE_PRODUCT_ALL_LINES_PATTERN =
	/^usage: .* <product\.\.\.\|all>/m;

after(stopFixtureTrees);

let acceptPath;

before(() => {
	const root = buildCheckFixtureTree({
		"dist/cloudsoup/storage/index.html": "<h1>Storage</h1>",
		"dist/cloudsoup/storage/amazon-s3/index.html": "<h1>Amazon S3</h1>",
	});
	copySourceTree(root, ["src", "scripts", "tests", "data"]);
	copyFixtureFiles(root, ["package.json", "package-lock.json"]);
	acceptPath = join(root, "scripts/run/site-acceptance.mjs");
});

const run = (...args) =>
	spawnSync(process.execPath, [acceptPath, ...args], { encoding: "utf8" });

it("acceptance requests TAP for both test runs and starts Playwright", () => {
	const { status, stdout } = run("cloudsunset", "--dry-run");
	assert.equal(status, 0);
	const lines = stdout
		.trim()
		.split("\n")
		.filter((line) => !line.startsWith("address observation: "));
	assert.equal(lines.length, 5);
	assert.equal(lines[0], "accept build: npm run --silent build");
	assert.match(lines[1], SUNSET_UNIT_TEST_COMMAND_PATTERN);
	assert.match(lines[2], SUNSET_SHARED_TEST_COMMAND_PATTERN);
	assert.equal(
		lines[3],
		"cloudsunset checks: node scripts/check/all.mjs cloudsunset --review-build",
	);
	assert.equal(
		lines[4],
		"cloudsunset browser: node node_modules/@playwright/test/cli.js test tests/browser/cloudsunset/ tests/browser/shared/ --reporter=json",
	);
});

it("plans the shared step once for all products", () => {
	const lines = run("all", "--dry-run", "--skip-browser")
		.stdout.trim()
		.split("\n");
	assert.equal(lines.filter((line) => SHARED_PATTERN.test(line)).length, 1);
	assert.equal(lines.length, 10);
	assert.deepEqual(
		lines.map((line) => line.split(":")[0]).sort(calculateTextOrder),
		[
			"accept build",
			"all shared",
			"cloudballoon checks",
			"cloudballoon unit",
			"cloudforest checks",
			"cloudforest unit",
			"cloudsoup checks",
			"cloudsoup unit",
			"cloudsunset checks",
			"cloudsunset unit",
		].sort(calculateTextOrder),
	);
});

it("plans each product Playwright selection and includes shared specs once", () => {
	const result = run("all", "--dry-run");
	assert.equal(result.status, 0, result.stderr);
	const rows = result.stdout
		.split("\n")
		.filter((line) => line.includes(" browser: "));
	assert.equal(rows.length, 4);
	assert.equal(
		rows.filter((line) => line.includes("tests/browser/shared/")).length,
		1,
	);
	for (const product of [
		"cloudsoup",
		"cloudballoon",
		"cloudforest",
		"cloudsunset",
	])
		assert.ok(
			rows.some(
				(line) =>
					line.startsWith(`${product} browser: `) &&
					line.includes(`tests/browser/${product}/`),
			),
		);
});

it("refuses retired port and lane options", () => {
	for (const flag of ["--port=9501", "--lanes=2"]) {
		const result = run("all", flag, "--dry-run");
		assert.equal(result.status, 2, result.stderr);
		assert.equal(result.stdout, "");
	}
});

it("plans only the explicitly listed public products and refuses a repeated product", () => {
	const selected = run("cloudballoon", "cloudsunset", "--dry-run");
	assert.equal(selected.status, 0, selected.stderr);
	assert.deepEqual(
		[...selected.stdout.matchAll(/^(\w+) browser: /gm)].map(
			([, product]) => product,
		),
		["cloudballoon", "cloudsunset"],
	);
	for (const products of [
		["cloudsunset", "cloudsunset"],
		["cloudsunset", "all"],
	]) {
		const refused = run(...products, "--dry-run");
		assert.equal(refused.status, 2, refused.stderr + refused.stdout);
		assert.match(refused.stderr, LEADING_USAGE_PRODUCT_ALL_LINES_PATTERN);
	}
});

it("leaves the browser step out of a dry run with --skip-browser", () => {
	assert.equal(
		run("cloudsunset", "--dry-run", "--skip-browser").stdout.trim().split("\n")
			.length,
		4,
	);
});

it("exits 2 for an unknown product or flag", () => {
	assert.equal(run("nothing").status, 2);
	assert.equal(run("cloudsoup", "--fast").status, 2);
	assert.equal(run().status, 2);
});

it("uses the same browser plan when the gate already ran unit and review checks", () => {
	const standalone = run("all", "--dry-run");
	const prepared = spawnSync(
		process.execPath,
		[acceptPath, "all", "--dry-run"],
		{
			encoding: "utf8",
			env: {
				...process.env,
				SITE_TEST_BUILD_READY: "1",
				SITE_STATE_ADDRESSES_ENABLED: "1",
			},
		},
	);
	assert.equal(standalone.status, 0, standalone.stderr);
	assert.equal(prepared.status, 0, prepared.stderr);
	const addresses = (stdout) =>
		stdout
			.trim()
			.split("\n")
			.filter(
				(line) =>
					line.includes(" browser:") ||
					line.startsWith("address observation: "),
			);
	assert.deepEqual(
		prepared.stdout.trim().split("\n"),
		addresses(standalone.stdout),
	);
});
