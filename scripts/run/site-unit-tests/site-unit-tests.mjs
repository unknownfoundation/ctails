// Run unit tests for the sites or a selected site.
// Usage: [<site|shared>]
import "../../shared/node/require-node-version.mjs";
import { listProductsByName } from "../../../src/shared/build/places.mjs";
import { ROOT } from "../../../src/shared/build/source-files.mjs";
import { REPOSITORY_LAYOUT } from "../../shared/config/repository-layout.mjs";
import { SHARED_PATHS } from "../../shared/config/command-paths.mjs";
import { writeProblemLine } from "../../shared/repository/output-lines.mjs";
import {
	TEST_CONCURRENCY_FLAG,
	discoverTests,
	requireTrackedTests,
	runSiteSuite,
	runSuiteCommand,
} from "../../../tests/runners/suites.mjs";

export const runSiteUnitTests = async (
	[site, extra],
	{
		root = ROOT,
		readProducts = listProductsByName,
		readFiles = discoverTests,
		verifyInventory = requireTrackedTests,
		runAll = runSiteSuite,
		runSuite = runSuiteCommand,
		environment = process.env,
	} = {},
) => {
	if (site === undefined) return await runAll(["unit"]);
	const products = readProducts();
	if (extra !== undefined || ![...products, "shared"].includes(site))
		throw new Error("choose shared or a site from " + products.join(", "));

	const folders = [REPOSITORY_LAYOUT.siteUnitPrefix + site];

	if (site === "cloudforest")
		folders.push(REPOSITORY_LAYOUT.forestSimulatorTests);

	const suffixes = [SHARED_PATHS.unitTestSuffix];

	verifyInventory(root, { folders, suffixes });

	const files = folders.flatMap((folder) => readFiles(root, folder, suffixes));

	if (!files.length) throw new Error(site + ": no unit tests selected");

	return runSuite(
		process.execPath,
		["--test", "--test-reporter=tap", TEST_CONCURRENCY_FLAG, ...files],
		environment,
	);
};

if (import.meta.main) {
	try {
		process.exitCode = await runSiteUnitTests(process.argv.slice(2));
	} catch (error) {
		writeProblemLine("site-unit-tests: " + error.message);
		process.exitCode = 1;
	}
}
