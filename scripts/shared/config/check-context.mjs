// CLI reads and generated directories share the same configured boundaries.
import { REPOSITORY_LAYOUT } from "./repository-layout.mjs";
import { PRODUCT_DISCOVERY } from "./product-discovery.mjs";
import { CHECK_READER } from "./check-reader.mjs";
import { ROOT } from "../../../src/shared/build/source-files.mjs";
import { REPORT_ROOT } from "./report-folders.mjs";
import { COMMAND_PATHS } from "./runner-paths.mjs";

export const CHECK_CONTEXT = Object.freeze({
	root: ROOT,
	layout: REPOSITORY_LAYOUT,
	authoredRoots: REPOSITORY_LAYOUT.authoredRoots,
	reader: CHECK_READER,
	discovery: PRODUCT_DISCOVERY,
	rootFlag: "--root=",
	maxCheckOutput: COMMAND_PATHS.maxCommandOutput,
	sourceFolder: REPOSITORY_LAYOUT.sourceFolder,
	distFolder: REPOSITORY_LAYOUT.distributionFolder,
	landingPage: REPOSITORY_LAYOUT.landingPage,
	nonCodeEntry: "build.mjs",
	skippedFolders: new Set([
		".git",
		"node_modules",
		"__pycache__",
		".cache",
		"coverage",
	]),
	generatedOutput: new RegExp(
		`^(?:${RegExp.escape(REPOSITORY_LAYOUT.distributionFolder)}|${RegExp.escape(REPORT_ROOT)})$`,
	),
	baselineFile: "tool-baselines.json",
});
