// Unit-test shelves mirror their logic modules by name.
// Usage: [--root=<folder>]
import { join } from "node:path";
import { writeOutputReport } from "../../shared/repository/output-lines.mjs";
import { buildCheckContext } from "../../shared/repository/build-check-context.mjs";
import { CHECK_CONTEXT } from "../../shared/config/check-context.mjs";
import { REPOSITORY_LAYOUT } from "../../shared/config/repository-layout.mjs";
import {
	listProofLayoutFindings,
	listUnitMirrorFindings,
	readToolTestSubjects,
} from "./find-test-subjects.mjs";
import {
	SITE_UNIT_FOLDERS,
	TEST_MIRRORS,
	TEST_PRACTICE,
	TOOL_TEST_EXCLUSIONS,
} from "./settings.mjs";

const RULE = "test-place";
const UNIT_TEST = /\.test\.mjs$/;
const MODULE = /\.m?js$/;
const isUnder = (path, folder) => path.startsWith(folder + "/");
export const checkTestPlace = (mirrors) => ({
	mirrorCount: mirrors.reduce((count, { tests }) => count + tests.length, 0),
	mirrorFindings: mirrors.flatMap(({ modules, tests, settings }) =>
		listUnitMirrorFindings(modules, tests, settings),
	),
});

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

const readProofLayout = (context) => {
	const { root, listCheckFiles, readFileText, hasPath, resolveRelativePath } =
		context;
	const { siteUnitPrefix, siteToolTests, siteTestSupport, siteTestPrefix } =
		REPOSITORY_LAYOUT;
	const paths = (folder) =>
		listCheckFiles(join(root, folder)).map(resolveRelativePath);
	const unit = paths(siteUnitPrefix);
	const tools = paths(siteToolTests);
	const support = paths(siteTestSupport);
	const subjectsOf = (path) =>
		readToolTestSubjects(
			path,
			readFileText(join(root, path)),
			siteTestPrefix,
		).filter((subject) => hasPath(join(root, subject)));
	const findings = listProofLayoutFindings(
		{ unit, tools, support, subjectsOf },
		{
			layout: REPOSITORY_LAYOUT,
			unitFolders: SITE_UNIT_FOLDERS,
			exclusions: TOOL_TEST_EXCLUSIONS,
			testFile: TEST_PRACTICE.testFile,
		},
	);
	return { unit, tools, support, findings };
};

const runTestPlace = (args) => {
	const context = buildCheckContext(args, CHECK_CONTEXT);
	const layout = readProofLayout(context);
	const mirrors = TEST_MIRRORS.map((settings) => readMirror(context, settings));
	const { mirrorCount, mirrorFindings } = checkTestPlace(mirrors);
	const findings = [...mirrorFindings, ...layout.findings];
	return writeOutputReport(
		context.buildCheckReport(RULE, findings, [
			[mirrorCount, "mirrored unit tests"],
			[layout.tools.length, "tool proof files"],
			[layout.support.length, "test support files"],
		]),
	);
};

if (import.meta.main) process.exitCode = runTestPlace(process.argv.slice(2));
