import assert from "node:assert/strict";
import { it } from "node:test";
import { GATE_RUN, SITE_GATES } from "../../../../run/gates/settings.mjs";

const BROWSER_SERVE_FETCH_GENERATE_PATTERN = /browser|serve|fetch|generate/;

it("offers no number of gates to run at once", () => {
	assert.deepEqual(Object.keys(GATE_RUN), ["checkCommand"]);
});

it("passes one thread to each pinned tool that offers a thread setting and nothing else to the others", () => {
	const checkArguments = (name, [command, ...expected]) => {
		const [entry, ...actual] = SITE_GATES.check.find(
			(gate) => gate.name === name,
		).args;
		assert.equal(entry, command);
		const options = (args) => {
			const entries = [];
			for (const argument of args) {
				if (argument.startsWith("-") || !entries.length)
					entries.push([argument]);
				else entries.at(-1).push(argument);
			}
			return entries.toSorted(([left], [right]) => left.localeCompare(right));
		};
		assert.deepEqual(options(actual), options(expected), name);
	};

	checkArguments("biome", [
		"node_modules/@biomejs/biome/bin/biome",
		"ci",
		"--config-path=biome.jsonc",
		"--max-diagnostics=none",
		"--error-on-warnings",
		"--threads=1",
		".",
	]);
	checkArguments("duplicates", [
		"node_modules/jscpd/run-jscpd.js",
		"--config",
		".jscpd.json",
		"--workers=1",
	]);
	checkArguments("unused", [
		"node_modules/knip/bin/knip.js",
		"--config",
		"knip.mjs",
		"--no-progress",
	]);
	checkArguments("spelling", [
		"node_modules/cspell/bin.mjs",
		"lint",
		"--config",
		"cspell.json",
		"--no-config-search",
		"--no-progress",
		"--no-color",
	]);
	checkArguments("imports", [
		"node_modules/dependency-cruiser/bin/dependency-cruiser.mjs",
		"--config",
		".dependency-cruiser.mjs",
		"--progress",
		"none",
		"--output-type",
		"err",
		"scripts",
		"tests",
		"src",
	]);
});

it("keeps the transcript in declaration order and requires the build for published checks", () => {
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
	assert.equal(SITE_GATES.check.at(-1).requires, "build");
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
