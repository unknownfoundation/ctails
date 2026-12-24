// Check the shelves that test and fixture discovery relies on.
// Usage: [--root=<folder>]
import { join } from "node:path";
import { writeOutputReport } from "../../shared/repository/output-lines.mjs";
import { buildCheckContext } from "../../shared/repository/build-check-context.mjs";
import { CHECK_CONTEXT } from "../../shared/config/check-context.mjs";
import { REPOSITORY_LAYOUT } from "../../shared/config/repository-layout.mjs";
import { calculateTextOrder } from "../../shared/repository/calculate-text-order.mjs";
import {
	BROWSER_RUNNER_FIXTURES,
	SITE_UNIT_FOLDERS,
	TEST_PRACTICE,
} from "./settings.mjs";

const RULE = "test-place";

const BUILD_TEST_EXTENSION = /\.build\.mjs$/;

const isUnder = (path, folder) => path.startsWith(`${folder}/`);

export const listProofLayoutFindings = (
	{
		unit,
		tools,
		fixtures = [],
		misplacedToolTests = [],
		misplacedRunners = [],
	},
	settings,
) => {
	const {
		layout,
		unitFolders,
		siteFolders = [],
		browserRunnerFixtures = [],
	} = settings;
	const findings = tools
		.filter((path) => BUILD_TEST_EXTENSION.test(path))
		.map(
			(path) => `${path}: put a build test in ${layout.siteIntegrationPrefix}`,
		);
	for (const path of misplacedRunners)
		findings.push(
			`${path}: put the runner in scripts/run/ or its proof in scripts/tests/`,
		);
	for (const path of misplacedToolTests)
		findings.push(
			`${path}: put the tool test in ${layout.toolUnitPrefix} or ${layout.toolIntegrationPrefix}`,
		);
	for (const path of fixtures) {
		if (
			layout.siteRunnerShelf.test(path) ||
			browserRunnerFixtures.includes(path)
		)
			continue;
		const relative = path.slice(layout.siteTestFixtures.length + 1).split("/");
		if (
			path.startsWith(`${layout.siteTestFixtures}/`) &&
			relative.length === 2 &&
			siteFolders.includes(relative[0])
		)
			continue;
		findings.push(
			`${path}: put a site fixture in ${layout.siteTestFixtures}/<site>/ or ${layout.siteTestFixtures}/shared/`,
		);
	}
	for (const path of unit) {
		if (layout.siteRunnerShelf.test(path)) continue;
		const [folder, member] = path
			.slice(layout.siteUnitPrefix.length)
			.split("/");
		if (path.includes("/fixtures/")) continue;
		if (!(member && unitFolders.includes(folder)))
			findings.push(
				`${path}: ${layout.siteUnitPrefix} mirrors site and shared source folders`,
			);
	}
	return findings.sort(calculateTextOrder);
};

const readProofLayout = (context) => {
	const { root, listCheckFiles, resolveRelativePath } = context;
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
		{ unit, tools, fixtures, misplacedToolTests, misplacedRunners },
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
	return writeOutputReport(
		context.buildCheckReport(RULE, layout.findings, [
			[layout.unit.length, "site unit files"],
			[layout.tools.length, "tool proof files"],
			[layout.support.length, "test support files"],
		]),
	);
};

if (import.meta.main) process.exitCode = runTestPlace(process.argv.slice(2));
