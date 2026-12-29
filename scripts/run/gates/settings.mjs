// Each gate names its child, required evidence and dependencies.
import {
	FULL_MATRIX_CELL_COUNT,
	FULL_MATRIX_GAME_COUNT,
} from "../../shared/config/forest-matrix-coverage.mjs";

const build = {
	name: "build",
	command: "npm",
	args: ["run", "--silent", "build"],
	count: /^site: [1-9]\d* products, \d+ shared files, [1-9]\d* files total$/,
};

const reviewBuild = { ...build, name: "review-build" };

// Gates, aggregate checks and test files run one at a time, and a tool that offers a thread setting
// gets one thread: developers work in several sessions on one machine, and a run that takes every core
// starves the others.
export const SITE_GATES = {
	check: [
		{
			name: "biome",
			args: [
				"node_modules/@biomejs/biome/bin/biome",
				"ci",
				"--config-path=biome.jsonc",
				"--max-diagnostics=none",
				"--error-on-warnings",
				"--threads=1",
				".",
			],
		},
		{
			name: "unused",
			args: [
				"node_modules/knip/bin/knip.js",
				"--config",
				"knip.mjs",
				"--no-progress",
			],
		},
		{
			name: "spelling",
			args: [
				"node_modules/cspell/bin.mjs",
				"lint",
				"--config",
				"cspell.json",
				"--no-config-search",
				"--no-progress",
				"--no-color",
			],
			count: /^CSpell: Files checked: [1-9]\d*, Issues found: 0 in 0 files\.$/,
		},
		{
			name: "imports",
			args: [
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
			],
			count:
				/^.+ no dependency violations found \([1-9]\d* modules, \d+ dependencies cruised\)$/,
		},
		{
			name: "duplicates",
			args: [
				"node_modules/jscpd/run-jscpd.js",
				"--config",
				".jscpd.json",
				"--workers=1",
			],
		},
		build,
		{
			name: "checks",
			args: ["scripts/check/all.mjs"],
			count: /^all: [1-9]\d* checks run, 0 failed$/,
			requires: "build",
		},
	],
	test: [
		build,
		{
			name: "published-addresses",
			args: ["scripts/check/all.mjs", "--check=review-addresses"],
			count: /^all: 1 checks run, 0 failed$/,
			requires: "build",
		},
		reviewBuild,
		{
			name: "unit",
			args: ["scripts/run/site-test-suites.mjs", "unit"],
			testSummary: true,
		},
		{
			name: "integration-tests",
			args: ["scripts/run/site-test-suites.mjs", "integration"],
			testSummary: true,
			requires: "review-build",
		},
		{
			name: "review-checks",
			args: ["scripts/check/all.mjs", "--review-build"],
			count: /^all: [1-9]\d* checks run, 0 failed$/,
			requires: "review-build",
		},
		{
			name: "forest-matrix",
			args: [
				"scripts/report/played-games/played-games.mjs",
				"--matrix",
				"--games=1",
			],
			count: new RegExp(
				`^played-games: ${FULL_MATRIX_CELL_COUNT} cells, ${FULL_MATRIX_GAME_COUNT} games, [1-9]\\d* steps, 0 findings$`,
			),
		},
		{
			name: "browser",
			args: ["node_modules/@playwright/test/cli.js", "test", "--reporter=json"],
			browserSummary: true,
			requires: ["review-build", "unit", "integration-tests", "review-checks"],
		},
	],
};

export const GATE_RUN = Object.freeze({
	checkCommand: "scripts/check/all.mjs",
});

// The registry owns direct command paths and npm aliases.
const PACKAGE_ENTRY =
	/^(?:node|python3?) (?:-[BI] )*((?:scripts|tests)\/[\w./-]+\.(?:mjs|py))(?=\s|$)/;

const GUIDE_COMMANDS = Object.freeze({
	"Build Commands": [
		["scripts/build/product/product.mjs"],
		["scripts/build/site/site.mjs"],
		["scripts/build/stylesheets/stylesheets.mjs"],
		["scripts/build/browser-scripts.mjs"],
		["scripts/build/distribution/distribution.mjs"],
		[null, "serve"],
	],
	"Test Commands": [
		[null, "report:build-comparison"],
		[null, "test:acceptance"],
		[null, "check:review-build"],
	],
	"Review Commands": [
		[null, "design-system"],
		[null, "report:frames"],
		[null, "report:review-page"],
		[null, "test:forest-matrix"],
		[null, "report:changed-pages"],
		[null, "test:mutation"],
	],
	"Generate Commands": [
		[null, "build:fonts"],
		[null, "build:schema"],
		[null, "build:wordmarks"],
	],
});

export const COMMAND_REGISTRY = Object.freeze({
	manifest: "package.json",
	groups: GUIDE_COMMANDS,
	packageEntry: PACKAGE_ENTRY,
	standalone: Object.freeze([
		"scripts/check/source-links/source-links.mjs",
		"scripts/report/matrix-census.mjs",
		"scripts/release/version-raised.mjs",
	]),
});
