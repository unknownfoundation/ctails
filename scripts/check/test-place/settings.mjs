// Test writes follow the fixture boundaries of their suites.

import { SITES } from "../../../src/sites.mjs";
import { REPOSITORY_LAYOUT } from "../../shared/config/repository-layout.mjs";

export const SITE_UNIT_FOLDERS = Object.freeze([
	...Object.keys(SITES),
	REPOSITORY_LAYOUT.familyFolder.slice(REPOSITORY_LAYOUT.sourcePrefix.length),
]);

// These inputs are read only by browser runner proofs beside their tools.
export const BROWSER_RUNNER_FIXTURES = Object.freeze([
	"tests/browser/shared/support/addresses/fixtures/registered-visibility-fixture.mjs",
	"tests/browser/shared/support/addresses/fixtures/sharded-address-fixture.mjs",
	"tests/browser/shared/support/family-rules/fixtures/address-visibility-fixture.mjs",
	"tests/browser/shared/support/fixtures/review-browser.mjs",
	"tests/browser/shared/support/fixtures/measure-review-fixture.mjs",
	"tests/browser/shared/support/fixtures/plant-review-runner.mjs",
]);

export const TEST_MIRRORS = Object.freeze([
	Object.freeze({
		sourcePrefix: `${REPOSITORY_LAYOUT.toolFolder}/`,
		unitPrefix: REPOSITORY_LAYOUT.toolUnitPrefix,
		enabledFolders: null,
		boundaryProofPrefix: REPOSITORY_LAYOUT.toolIntegrationPrefix,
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
