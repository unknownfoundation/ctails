import assert from "node:assert/strict";
import { it } from "node:test";
import { SITE_GATES } from "../../../../run/gates/settings.mjs";

const BROWSER_SERVE_FETCH_GENERATE_PATTERN = /browser|serve|fetch|generate/;

it("runs static checks before building and checks the published files last", () => {
	assert.deepEqual(
		SITE_GATES.check.map(({ name }) => name),
		["biome", "unused", "spelling", "imports", "duplicates", "build", "checks"],
	);
	assert.ok(
		SITE_GATES.check.every(
			({ args }) =>
				!args.some((arg) => BROWSER_SERVE_FETCH_GENERATE_PATTERN.test(arg)),
		),
	);
});

it("runs the unit suite and review checks once before Playwright", () => {
	const names = SITE_GATES.test.map(({ name }) => name);
	assert.deepEqual(names, [
		"build",
		"published-addresses",
		"review-build",
		"unit",
		"integration-tests",
		"review-checks",
		"forest-matrix",
		"browser",
	]);
	const checks = SITE_GATES.test.find(({ name }) => name === "review-checks");
	assert.deepEqual(checks.args, ["scripts/check/all.mjs", "--review-build"]);
	assert.equal(checks.requires, "review-build");
	const browser = SITE_GATES.test.find(({ name }) => name === "browser");
	assert.deepEqual(browser.requires, [
		"review-build",
		"unit",
		"integration-tests",
		"review-checks",
	]);
});
