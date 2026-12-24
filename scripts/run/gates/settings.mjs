// Each gate names its child, required evidence and dependencies.
import { fileURLToPath } from "node:url";
import { listProductsInBarOrder } from "../../../src/shared/build/places.mjs";

const build = {
	name: "build",
	command: "npm",
	args: ["run", "--silent", "build"],
	count: /^site: [1-9]\d* products, \d+ shared files, [1-9]\d* files total$/,
};
const reviewBuild = { ...build, name: "review-build" };
export const buildAcceptanceCountPattern = (size) => {
	return new RegExp(`^accept: ${size} products, ${size} accepted, 0 refused$`);
};

export const SITE_GATES = {
	check: [
		{
			name: "unused",
			args: [
				fileURLToPath(
					new URL(
						"../../check/unused-exports/unused-exports.mjs",
						import.meta.url,
					),
				),
			],
			count: /^unused: .+, 0 findings, Knip exit [01]$/,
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
				fileURLToPath(
					new URL("../../check/duplicates/duplicates.mjs", import.meta.url),
				),
			],
			count:
				/^duplicates: [1-9]\d* sources, \d+ clones, .+% duplicated, 0 findings, tool exit 0$/,
		},
		build,
		{
			name: "checks",
			args: ["scripts/check/all/all.mjs"],
			count: /^all: [1-9]\d* checks run, 0 failed$/,
			requires: "build",
		},
	],
	test: [
		build,
		{
			name: "published-addresses",
			args: ["scripts/check/all/all.mjs", "--check=review-addresses"],
			count: /^all: 1 checks run, 0 failed$/,
			requires: "build",
		},
		{
			name: "golden",
			args: ["scripts/run/build-golden/build-golden.mjs", "report"],
			informational: true,
			requires: "build",
		},
		reviewBuild,
		{
			name: "unit",
			args: ["scripts/run/site-test-suites/site-test-suites.mjs", "unit"],
			testSummary: true,
		},
		{
			name: "build-tests",
			args: ["scripts/run/site-test-suites/site-test-suites.mjs", "build"],
			testSummary: true,
			requires: "review-build",
		},
		{
			name: "browser",
			args: ["scripts/run/site-acceptance/site-acceptance.mjs", "all"],
			count: buildAcceptanceCountPattern(listProductsInBarOrder().length),
			requires: "review-build",
			prerequisite: "browser",
		},
	],
};

export const GATE_RUN = Object.freeze({
	checkCommand: "scripts/check/all/all.mjs",
	browserLibrary: "../../shared/browser-preview/chrome-devtools-session.mjs",
});

// The registry owns direct command paths and npm aliases.
const PACKAGE_ENTRY =
	/^(?:node|python3?) (?:-[BI] )*((?:scripts|tests)\/[\w./-]+\.(?:mjs|py))(?=\s|$)/;
const GUIDE_COMMANDS = Object.freeze({
	"Build Commands": [
		["scripts/build/product/product.mjs"],
		["scripts/build/site/site.mjs"],
		["scripts/build/stylesheets/stylesheets.mjs"],
		["scripts/build/browser-scripts/browser-scripts.mjs"],
		["scripts/build/distribution/distribution.mjs"],
		[null, "serve"],
	],
	"Test Commands": [["scripts/run/build-golden/build-golden.mjs"]],
	"Browser Commands": [
		["tests/browser/shared/support/addresses/run.mjs"],
		["tests/browser/shared/support/frames/run.mjs"],
		["tests/browser/shared/support/geometry/run.mjs"],
		["tests/browser/shared/support/loader/run.mjs"],
		["tests/browser/shared/support/motion/run.mjs"],
		["tests/browser/shared/support/addresses/address-counts.mjs"],
	],
	"Review Commands": [
		["scripts/report/capture-frames/capture-frames.mjs"],
		["scripts/report/dump-pages/dump-pages.mjs"],
		["scripts/report/review-page/review-page.mjs"],
		["scripts/report/style-audit/style-audit.mjs"],
		["scripts/report/weight-by-kind/weight-by-kind.mjs"],
		["scripts/report/played-games/played-games.mjs"],
		["scripts/report/changed-pages/changed-pages.mjs"],
		[null, "run:mutation-tests"],
		["scripts/shared/build-comparison/compare-pages.mjs"],
		["scripts/shared/build-comparison/compare-trees.mjs"],
	],
	"Generate Commands": [
		[null, "build:fonts"],
		[null, "build:schema"],
		[null, "build:ui-catalogue"],
		[null, "build:wordmarks"],
	],
});

export const COMMAND_REGISTRY = Object.freeze({
	manifest: "package.json",
	groups: GUIDE_COMMANDS,
	packageEntry: PACKAGE_ENTRY,
	standalone: Object.freeze([
		"scripts/check/source-links/source-links.mjs",
		"scripts/report/table-layout-capture/table-layout-capture.mjs",
		"scripts/release/version-raised/version-raised.mjs",
		"tests/browser/shared/support/button-review/button-padding-and-forest.mjs",
	]),
});
