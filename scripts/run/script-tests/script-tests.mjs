// Tooling tests run through the selected unit or integration folder.
// Usage: [unit|integration] [<files>]
import { SHARED_PATHS } from "../../shared/config/command-paths.mjs";
import "../../shared/require-node-version.mjs";
import { relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { runSuiteCommand, scriptTestGroup } from "../site-test-suites.mjs";
import {
	TEST_CONCURRENCY_FLAG,
	discoverTests,
} from "../../shared/repository/test-discovery.mjs";
import { writeProblemLine } from "../../shared/repository/output-lines.mjs";
import { buildTestChildEnvironment } from "./build-test-child-environment.mjs";
import { SCRIPT_TEST_LEVELS } from "./settings.mjs";

const ROOT = fileURLToPath(new URL("../../../", import.meta.url));

const TEST_SUFFIXES = Object.freeze([SHARED_PATHS.unitTestSuffix]);

const runTestFiles = (selected, { environment, runSuite }) =>
	runSuite(
		process.execPath,
		["--test", "--test-reporter=tap", TEST_CONCURRENCY_FLAG, ...selected],
		buildTestChildEnvironment(environment),
	);

export const selectScriptTests = (root, files, { folder, inventory }) => {
	const eligible = inventory.filter(
		(file) => file.startsWith(folder) && scriptTestGroup(file) === "unit",
	);
	const selected = files.length
		? files.map((file) => relative(root, resolve(root, file)))
		: eligible;

	if (new Set(selected).size !== selected.length)
		throw new Error("repeated test file");
	for (const file of selected)
		if (!eligible.includes(file))
			throw new Error(`${file}: not an eligible test file`);
	if (!selected.length)
		throw new Error(`${folder}: no .test.mjs files selected`);

	return selected;
};

export const runScriptTests = async (
	[level, ...files],
	{
		root = ROOT,
		environment = process.env,
		readFiles = discoverTests,
		runSuite = runSuiteCommand,
		writeProblem = writeProblemLine,
	} = {},
) => {
	if (level !== undefined && !Object.hasOwn(SCRIPT_TEST_LEVELS, level)) {
		writeProblem(
			"usage: node scripts/run/script-tests/script-tests.mjs [unit|integration] [files]",
		);
		return 2;
	}

	let exit = 0;
	for (const name of level ? [level] : Object.keys(SCRIPT_TEST_LEVELS)) {
		const folder = SCRIPT_TEST_LEVELS[name];
		try {
			const selected = selectScriptTests(root, files, {
				folder,
				inventory: readFiles(root, folder, TEST_SUFFIXES),
			});
			exit = Math.max(
				exit,
				await runTestFiles(selected, { environment, runSuite }),
			);
		} catch (error) {
			writeProblem(`script tests: ${name}: ${error.message}`);
			exit = Math.max(exit, 1);
		}
	}
	return exit;
};

if (import.meta.main)
	process.exitCode = await runScriptTests(process.argv.slice(2));
