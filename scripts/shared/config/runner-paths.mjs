// Runner inputs and receipts identify the work each command starts.
const MAX_TOOL_OUTPUT = 32 * 1024 * 1024;

export const COMMAND_PATHS = Object.freeze({
	cloneReceiptSuffix: "/jscpd-report.json",
	cloudforestPagesRenderPagesModule: "src/cloudforest/build/render-pages.mjs",
	dataFolderExport: "src/sites.mjs:DATA_FOLDER",
	duplicateDetectorEntry: "../../../node_modules/jscpd/run-jscpd.js",
	duplicateRulesFile: ".jscpd.json",
	familyFolderExport: "src/sites.mjs:FAMILY_FOLDER",
	fixtureBrowserExport:
		"tests/browser/shared/support/fixtures/review-browser.mjs:browser",
	fixtureBrowserViewsExport:
		"tests/browser/shared/support/fixtures/review-browser.mjs:viewsOf",
	fixtureBrowserWaitExport:
		"tests/browser/shared/support/fixtures/review-browser.mjs:sleep",
	pressEntryExport: "src/shared/sound/bind-press.mjs:bindPress",
	productBundleModule:
		"scripts/shared/browser-bundles/build-product-page-bundle.mjs",
	relativeDuplicateRulesFile: "../../../.jscpd.json",
	relativeExportRulesFile: "../../../knip.mjs",
	reviewRunnerFixtureModule:
		"tests/browser/shared/support/fixtures/plant-review-runner.mjs",
	runnersMutateDefaultExport:
		"scripts/run/mutation-tests/format-mutation-test-events.mjs:default",
	runnersMutateModule:
		"scripts/run/mutation-tests/format-mutation-test-events.mjs",
	maxCommandOutput: MAX_TOOL_OUTPUT,
	soundBundleModule: "scripts/shared/browser-bundles/build-sound-script.mjs",
	soundEntryExport: "src/shared/sound/sound-preference.mjs:startSound",
	sourceBuildRegistryModule: "src/shared/build/places.mjs",
	sourceFolderExport: "src/sites.mjs:SOURCE_FOLDER",
	sourceRegistryExport: "src/sites.mjs:SITES",
	tableBrowserEntryExport: "src/cloudforest/deferred-table.mjs:startBoardViews",
	unusedExportDetectorEntry: "../../../node_modules/knip/bin/knip.js",
});
