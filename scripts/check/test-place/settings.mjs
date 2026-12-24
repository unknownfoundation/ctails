// Test writes follow the fixture boundaries of their suites.
import { REPOSITORY_LAYOUT } from "../../shared/config/repository-layout.mjs";

export const TEST_MIRRORS = Object.freeze([
	Object.freeze({
		sourcePrefix: REPOSITORY_LAYOUT.toolFolder + "/",
		unitPrefix: REPOSITORY_LAYOUT.toolUnitPrefix,
		enabledFolders: null,
	}),
	Object.freeze({
		sourcePrefix: REPOSITORY_LAYOUT.sourcePrefix,
		unitPrefix: REPOSITORY_LAYOUT.siteUnitPrefix,
		enabledFolders: Object.freeze(["shared"]),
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
