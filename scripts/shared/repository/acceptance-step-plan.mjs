import { REPOSITORY_LAYOUT } from "../config/repository-layout.mjs";
import { SHARED_PATHS } from "../config/command-paths.mjs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { TEST_CONCURRENCY_FLAG, discoverTests } from "./test-discovery.mjs";

const SITE = fileURLToPath(new URL("../../../", import.meta.url));

const CROSS_PRODUCT_FOLDER = "shared";

const TEST_SUFFIXES = [SHARED_PATHS.unitTestSuffix];

const TEST_COUNT = /^# (tests|pass|fail) (\d+)$/gm;

const SPEC_TEST_COUNT = /^ℹ tests \d+$/m;

const CHECKS_LINE = /^all: (\d+) checks run, (\d+) failed$/;

const lastLine = (text) => text.trimEnd().split("\n").at(-1) ?? "";

const judgeTestStep = (label, { status, stdout }) => {
	if (SPEC_TEST_COUNT.test(stdout)) {
		return {
			passed: false,
			summary: "(expected TAP test summary, received spec output)",
			figures: `${label} missing`,
		};
	}
	const counts = new Map(
		[...stdout.matchAll(TEST_COUNT)].map(([line, name, value]) => [
			name,
			{ value: Number(value), line: line.trim() },
		]),
	);
	const lines = ["tests", "pass", "fail"]
		.map((name) => counts.get(name)?.line)
		.filter(Boolean);
	const [tests, pass, fail] = ["tests", "pass", "fail"].map(
		(name) => counts.get(name)?.value,
	);
	const passed = status === 0 && tests > 0 && pass === tests && fail === 0;
	return {
		passed,
		summary: lines.join("\n") || "(missing summary line)",
		figures:
			tests === undefined
				? `${label} missing`
				: `${label} ${pass ?? "?"}/${tests}`,
	};
};

const judgeCrossProductStep = (result) => judgeTestStep("shared", result);

export const requiredTestFiles = (scope) => {
	const relative = `${REPOSITORY_LAYOUT.siteUnitPrefix}${scope}`;
	const files = discoverTests(SITE, relative, TEST_SUFFIXES);
	if (!files.length) throw new Error(`${relative}: no test files selected`);
	return files.map((file) => join(SITE, file));
};

// Each judge returns { passed, summary (the lines as printed), figures (for the product line) }.
export const judgeUnitStep = (result) => judgeTestStep("unit", result);

export const judgeChecksStep = ({ status, stdout }) => {
	const line = lastLine(stdout),
		found = CHECKS_LINE.exec(line);
	const passed =
		status === 0 &&
		Boolean(found) &&
		Number(found[1]) > 0 &&
		Number(found[2]) === 0;
	return {
		passed,
		summary: found ? line : "(missing summary line)",
		figures: found
			? `checks ${found[1]} run ${found[2]} failed`
			: "checks missing",
	};
};

export const judgeBrowserStep = ({ status, stdout }) => {
	let stats;
	try {
		({ stats } = JSON.parse(stdout));
	} catch {
		return {
			passed: false,
			summary: "(missing Playwright summary)",
			figures: "browser missing",
		};
	}
	const { expected, unexpected, flaky, skipped } = stats ?? {};
	const passed =
		status === 0 &&
		expected > 0 &&
		unexpected === 0 &&
		flaky === 0 &&
		skipped === 0;
	return {
		passed,
		summary: `Playwright: ${expected ?? 0} passed, ${unexpected ?? 0} unexpected, ${flaky ?? 0} flaky, ${skipped ?? 0} skipped`,
		figures: `browser ${expected ?? 0} passed`,
	};
};

export const planCrossProductStep = (
	files = requiredTestFiles(CROSS_PRODUCT_FOLDER),
) => {
	return {
		name: "shared",
		judge: judgeCrossProductStep,
		command: process.execPath,
		args: ["--test", "--test-reporter=tap", TEST_CONCURRENCY_FLAG, ...files],
	};
};

// `cachedCrossProductTests` is the result of the shared tests already run for several products; the step then holds it
// (`cached`) and neither runs nor prints it again.
export const planSteps = (
	product,
	{
		includeShared = true,
		files,
		groupFiles,
		cachedCrossProductTests,
		prepared = false,
	} = {},
) => {
	const browser = {
		name: "browser",
		browser: true,
		judge: judgeBrowserStep,
		command: process.execPath,
		args: [
			"node_modules/@playwright/test/cli.js",
			"test",
			`tests/browser/${product}/`,
			...(includeShared ? ["tests/browser/shared/"] : []),
			"--reporter=json",
		],
	};
	if (prepared) return [browser];
	return [
		{
			name: "unit",
			judge: judgeUnitStep,
			command: process.execPath,
			args: [
				"--test",
				"--test-reporter=tap",
				TEST_CONCURRENCY_FLAG,
				...(files ?? requiredTestFiles(product)),
			],
		},
		cachedCrossProductTests
			? {
					name: "shared",
					judge: judgeCrossProductStep,
					cached: cachedCrossProductTests,
				}
			: planCrossProductStep(groupFiles),
		{
			name: "checks",
			judge: judgeChecksStep,
			command: process.execPath,
			args: ["scripts/check/all.mjs", product, "--review-build"],
		},
		browser,
	];
};
