// Enabled unit-test shelves mirror their logic modules by name.
// Usage: [--root=<folder>]
import { join } from "node:path";
import { writeOutputReport } from "../../shared/repository/output-lines.mjs";
import { buildCheckContext } from "../../shared/repository/build-check-context.mjs";
import { CHECK_CONTEXT } from "../../shared/config/check-context.mjs";
import { REPOSITORY_LAYOUT } from "../../shared/config/repository-layout.mjs";
import { checkHeldSourceFindings } from "../source-rules/check-held-source-findings.mjs";
import {
	listMisplacedTests,
	listUnitMirrorFindings,
	readTestSubjects,
} from "./find-test-subjects.mjs";
import { TEST_MIRRORS } from "./settings.mjs";

const RULE = "test-place";
const UNIT_TEST = /\.test\.mjs$/;
const MODULE = /\.m?js$/;
const isUnder = (path, folder) => path.startsWith(folder + "/");
const isMirroredTest = (path, { unitPrefix, enabledFolders }) =>
	enabledFolders === null
		? path.startsWith(unitPrefix)
		: enabledFolders.some((folder) => isUnder(path, unitPrefix + folder));

export const checkTestPlace = (tests, mirrors, layout) => {
	const legacy = tests.filter(
		({ path }) =>
			!mirrors.some(({ settings }) => isMirroredTest(path, settings)),
	);
	const placement = listMisplacedTests(legacy, {
		sourcePrefix: layout.sourcePrefix,
		unitPrefix: layout.siteUnitPrefix,
		familyFolder: layout.familyFolder,
	});
	return {
		legacyCount: legacy.length,
		mirrorCount: mirrors.reduce(
			(count, mirror) => count + mirror.tests.length,
			0,
		),
		...placement,
		mirrorFindings: mirrors.flatMap(
			({ modules, tests: mirrorTests, settings }) =>
				listUnitMirrorFindings(modules, mirrorTests, settings),
		),
	};
};

const readMirror = (context, settings) => {
	const { root, listCheckFiles, readFileText, resolveRelativePath } = context;
	const modules = [];
	const tests = [];
	for (const folder of settings.enabledFolders ?? [""]) {
		for (const file of listCheckFiles(
			join(root, settings.sourcePrefix, folder),
			(name) => MODULE.test(name),
		)) {
			const path = resolveRelativePath(file);
			if (
				UNIT_TEST.test(path) ||
				path.includes("/fixtures/") ||
				path.endsWith("/build-finding-plants.mjs") ||
				isUnder(path, REPOSITORY_LAYOUT.toolTestDirectory)
			)
				continue;
			modules.push({ path, source: readFileText(file) });
		}
		for (const file of listCheckFiles(
			join(root, settings.unitPrefix, folder),
			(name) => UNIT_TEST.test(name),
		)) {
			const path = resolveRelativePath(file);
			if (!path.includes("/fixtures/")) tests.push(path);
		}
	}
	return { modules, tests, settings };
};

const runTestPlace = (args) => {
	const context = buildCheckContext(args, CHECK_CONTEXT);
	const { root, listCheckFiles, readFileText, hasPath, resolveRelativePath } =
		context;
	const { siteUnitPrefix, sourcePrefix } = REPOSITORY_LAYOUT;
	const mirrors = TEST_MIRRORS.map((settings) => readMirror(context, settings));
	const tests = listCheckFiles(join(root, siteUnitPrefix), (name) =>
		UNIT_TEST.test(name),
	).map((file) => {
		const path = resolveRelativePath(file);
		return {
			path,
			subjects: readTestSubjects(path, readFileText(file), sourcePrefix).filter(
				(subject) => hasPath(join(root, subject)),
			),
		};
	});
	const {
		observations,
		owned,
		unplaced,
		legacyCount,
		mirrorCount,
		mirrorFindings,
	} = checkTestPlace(tests, mirrors, REPOSITORY_LAYOUT);
	const findings = [...mirrorFindings];

	checkHeldSourceFindings(RULE, observations, {
		findings,
		baseline: {
			context,
			baselineFile: CHECK_CONTEXT.baselineFile,
			options: { repositoryWide: true },
		},
	});
	return writeOutputReport(
		context.buildCheckReport(RULE, findings, [
			[legacyCount, "unit tests", "no unit tests in scope"],
			[owned, "unit tests with a directly identifiable source folder"],
			[unplaced.length, "unit tests without an identifiable source folder"],
			[mirrorCount, "mirrored unit tests"],
		]),
	);
};

if (import.meta.main) process.exitCode = runTestPlace(process.argv.slice(2));
