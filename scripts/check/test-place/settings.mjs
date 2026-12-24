// Test writes follow the fixture boundaries of their suites.

import { SITES } from "../../../src/sites.mjs";
import { REPOSITORY_LAYOUT } from "../../shared/config/repository-layout.mjs";

export const SITE_UNIT_FOLDERS = Object.freeze([
	...Object.keys(SITES),
	REPOSITORY_LAYOUT.familyFolder.slice(REPOSITORY_LAYOUT.sourcePrefix.length),
]);

export const TOOL_TEST_EXCLUSIONS = Object.freeze({
	"tests/tools/runners/review-runners.test.mjs":
		"Exercises the frame, press, motion and loader runners with their shared capture contract.",
});

export const TEST_MIRRORS = Object.freeze([
	Object.freeze({
		sourcePrefix: REPOSITORY_LAYOUT.toolFolder + "/",
		unitPrefix: REPOSITORY_LAYOUT.toolUnitPrefix,
		enabledFolders: null,
	}),
	Object.freeze({
		sourcePrefix: REPOSITORY_LAYOUT.sourcePrefix,
		unitPrefix: REPOSITORY_LAYOUT.siteUnitPrefix,
		enabledFolders: SITE_UNIT_FOLDERS,
	}),
]);

export const TEST_PRACTICE = Object.freeze({
	toolTestPrefix: "scripts/",
	testFile: /(?:\.test|\.build)\.mjs$/,
	scriptFile: /\.m?js$/,
	configurationFolder: "config",
	scratchFolders: Object.freeze(["scripts", "src", "tests"]),
	siteTestPrefix: "tests/",
	gitFixtureFile: "scripts/shared/testing/fixtures/git-fixture.mjs",
});
