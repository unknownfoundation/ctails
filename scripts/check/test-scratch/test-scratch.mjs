// Disposable writes from commands, build code and tests belong in repository scratch.
// Usage: [--root=<folder>]
import { writeOutputReport } from "../../shared/repository/output-lines.mjs";
import { join } from "node:path";
import { CHECK_CONTEXT } from "../../shared/config/check-context.mjs";
import { buildCheckContext } from "../../shared/repository/build-check-context.mjs";
import { TEST_PRACTICE } from "../test-place/settings.mjs";
import { checkTestScratch } from "./check-test-scratch.mjs";
import { REPOSITORY_LAYOUT } from "../../shared/config/repository-layout.mjs";
import { checkHeldSourceFindings } from "../source-rules/check-held-source-findings.mjs";

export const collectScratchFindings = (files, practice, sourcePrefix) => {
	const findings = [];
	const observations = [];
	let checkedFiles = 0;
	for (const { path, source } of files) {
		checkedFiles++;
		const isTest = practice.testFile.test(path);
		const inTestSuite =
			path.startsWith(practice.siteTestPrefix) ||
			(path.startsWith(practice.toolTestPrefix) &&
				(isTest ||
					path.includes("/fixtures/") ||
					path.startsWith("scripts/shared/testing/")));

		const problems = checkTestScratch(path, source, {
			isTest,
			checkGit: inTestSuite && path !== practice.gitFixtureFile,
		});
		if (path.startsWith(sourcePrefix))
			for (const message of problems)
				observations.push({
					path,
					subject: message.slice(path.length + 1),
					message,
				});
		else findings.push(...problems);
	}
	return { findings, observations, checkedFiles };
};

const runTestScratch = (args) => {
	const context = buildCheckContext(args, CHECK_CONTEXT);
	const {
		root,
		listCheckFiles,
		readFileText,
		resolveRelativePath,
		buildCheckReport,
	} = context;
	const files = TEST_PRACTICE.scratchFolders.flatMap((folder) =>
		listCheckFiles(join(root, folder), (name) =>
			TEST_PRACTICE.scriptFile.test(name),
		),
	);
	function* readFiles() {
		for (const file of files)
			yield { path: resolveRelativePath(file), source: readFileText(file) };
	}
	const { findings, observations, checkedFiles } = collectScratchFindings(
		readFiles(),
		TEST_PRACTICE,
		REPOSITORY_LAYOUT.sourcePrefix,
	);
	checkHeldSourceFindings("test-scratch", observations, {
		findings,
		baseline: {
			context,
			baselineFile: CHECK_CONTEXT.baselineFile,
			options: { repositoryWide: true },
		},
	});

	return writeOutputReport(
		buildCheckReport("test-scratch", findings, [
			[checkedFiles, "tool and test files", "no tool or test files were read"],
		]),
	);
};

if (import.meta.main) process.exitCode = runTestScratch(process.argv.slice(2));
