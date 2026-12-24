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
	BROWSER_RUNNER_FIXTURES,
	SITE_UNIT_FOLDERS,
	TEST_MIRRORS,
	TEST_PRACTICE,
} from "./settings.mjs";

const RULE = "test-place";
const UNIT_TEST = /\.test\.mjs$/;
const MODULE = /\.m?js$/;
const isUnder = (path, folder) => path.startsWith(`${folder}/`);
export const checkTestPlace = (mirrors) => ({
	mirrorCount: mirrors.reduce((count, { tests }) => count + tests.length, 0),
	mirrorFindings: mirrors.flatMap(({ modules, tests, settings }) =>
		listUnitMirrorFindings(modules, tests, settings),
	),
});

const readBoundaryProofs = (context, settings, modules) => {
	const prefix = settings.boundaryProofPrefix;
	if (!prefix) return [];
	const { root, listCheckFiles, resolveRelativePath } = context;
	const stems = new Set(modules.map(({ path }) => path.replace(MODULE, "")));
	return listCheckFiles(join(root, prefix), (name) => UNIT_TEST.test(name))
		.map(resolveRelativePath)
		.filter(
			(path) =>
				!path.includes("/fixtures/") &&
				stems.has(
					settings.sourcePrefix +
						path.slice(prefix.length).replace(UNIT_TEST, ""),
				),
		);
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
		for (const prefix of [
			settings.unitPrefix,
			...(settings.additionalUnitPrefixes ?? []),
		]) {
			for (const file of listCheckFiles(join(root, prefix, folder), (name) =>
				UNIT_TEST.test(name),
			)) {
				const path = resolveRelativePath(file);
				if (!path.includes("/fixtures/")) tests.push(path);
			}
		}
	}
	tests.push(...readBoundaryProofs(context, settings, modules));
	return { modules, tests, settings };
};

const readProofLayout = (context) => {
	const { root, listCheckFiles, readFileText, hasPath, resolveRelativePath } =
		context;
	const {
		siteUnitPrefix,
		siteRunnerShelf,
		siteBrowserTests,
		siteBrowserSupport,
		siteTestSupport,
		siteTestPrefix,
		toolFolder,
		toolTestDirectory,
	} = REPOSITORY_LAYOUT;
	const paths = (folder) =>
		listCheckFiles(join(root, folder)).map(resolveRelativePath);
	const unit = paths(siteUnitPrefix);
	// Browser and site support proofs remain beside their tools.
	const tools = [
		...paths(siteTestSupport),
		...paths(siteBrowserTests).filter((path) => siteBrowserSupport.test(path)),
	].filter((path) => TEST_PRACTICE.testFile.test(path));
	const support = paths(siteTestSupport).filter(
		(path) => !TEST_PRACTICE.testFile.test(path),
	);
	const subjectsOf = (path) =>
		readToolTestSubjects(
			path,
			readFileText(join(root, path)),
			siteTestPrefix,
		).filter((subject) => hasPath(join(root, subject)));
	const misplacedRunners = paths(siteTestPrefix).filter((path) =>
		siteRunnerShelf.test(path),
	);
	const fixtures = paths(siteTestPrefix).filter((path) =>
		path.includes("/fixtures/"),
	);
	const misplacedToolTests = paths(toolFolder).filter(
		(path) =>
			TEST_PRACTICE.testFile.test(path) &&
			!isUnder(path, toolTestDirectory) &&
			!path.includes("/fixtures/"),
	);
	const findings = listProofLayoutFindings(
		{ unit, tools, subjectsOf, fixtures, misplacedToolTests, misplacedRunners },
		{
			layout: REPOSITORY_LAYOUT,
			unitFolders: SITE_UNIT_FOLDERS,
			siteFolders: SITE_UNIT_FOLDERS,
			browserRunnerFixtures: BROWSER_RUNNER_FIXTURES,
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
			[mirrorCount, "mirrored tests"],
			[layout.tools.length, "tool proof files"],
			[layout.support.length, "test support files"],
		]),
	);
};

if (import.meta.main) process.exitCode = runTestPlace(process.argv.slice(2));
