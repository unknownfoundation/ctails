import { join } from "node:path";
import { fileURLToPath } from "node:url";
import {
	checkAddressObservations,
	readAddressCounts,
} from "../../../tests/browser/shared/support/addresses/address-counts.mjs";
import { TEST_CONCURRENCY_FLAG, discoverTests } from "./test-discovery.mjs";

const SITE = fileURLToPath(new URL("../../../", import.meta.url));
const CROSS_PRODUCT_FOLDER = "shared";
const TEST_SUFFIXES = [".test.mjs"];
const TEST_COUNT = /^# (tests|pass|fail) (\d+)$/gm;
const SPEC_TEST_COUNT = /^ℹ tests \d+$/m;
const CHECKS_LINE = /^all: (\d+) checks run, (\d+) failed$/;
const SKIP_LINE = /^SKIP /m;
const SOUP_CASES_LINE = /^built-addresses: (\d+) Cloud Soup cases checked$/;

export const requiredTestFiles = (scope) => {
	const relative = `tests/unit/${scope}`;
	const files = discoverTests(SITE, relative, TEST_SUFFIXES);
	if (!files.length) throw new Error(`${relative}: no test files selected`);
	return files.map((file) => join(SITE, file));
};

const lastLine = (text) => text.trimEnd().split("\n").at(-1) ?? "";

// Each judge returns { passed, summary (the lines as printed), figures (for the product line) }.
export const judgeUnitStep = (result) => judgeTestStep("unit", result);
const judgeCrossProductStep = (result) => judgeTestStep("shared", result);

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

const missingAddresses = (summary) => {
	return {
		passed: false,
		summary: `(${summary})`,
		figures: "addresses missing",
	};
};

export const judgeAddressesStep = (
	{ status, stdout, stderr = "" },
	{ plan },
) => {
	const lines = stdout.trimEnd().split("\n");
	const summaries = lines.filter(
		(summary) =>
			summary.startsWith("built-addresses:") &&
			!summary.endsWith(" Cloud Soup cases checked"),
	);
	if (summaries.length > 1)
		return missingAddresses("duplicate terminal address summaries");
	if (!summaries.length) return missingAddresses("missing summary line");
	const [line] = summaries;
	const counts = readAddressCounts(line);
	if (!counts || line !== lines.at(-1))
		return missingAddresses("malformed terminal address summary");

	const { "addresses selected": selected, kinds, findings } = counts;
	const differences = findSoupCountDifferences(plan, lines);
	const scopes = lines.filter((scope) =>
		scope.startsWith("built-addresses scope:"),
	);
	if (
		scopes.length !== 1 ||
		scopes[0] !== `built-addresses scope: ${plan.scope}`
	) {
		differences.push(
			`expected one address scope for ${plan.scope}, received ${scopes.join(" and ") || "none"}`,
		);
	}
	checkAddressObservations(lines, plan, {
		exit: status,
		problems: differences,
		totals: counts,
	});
	if (plan.skips.length)
		differences.push("acceptance requires zero planned skips");
	if ([stdout, stderr].some((stream) => SKIP_LINE.test(stream)))
		differences.push("unexpected skip diagnostics");
	const reported = [stdout, stderr].reduce(
		(total, stream) => total + [...stream.matchAll(/^FOUND /gm)].length,
		0,
	);
	if (!findings && (kinds || reported))
		differences.push("zero findings reported with finding diagnostics");
	else if (reported !== findings)
		differences.push(
			`${reported} diagnostics for ${findings} reported findings`,
		);

	return {
		passed: status === 0 && !differences.length && findings === 0,
		summary: differences.length
			? `incomplete address work (${differences.join(", ")})\n${line}`
			: line,
		figures: `addresses ${selected} ${findings} findings`,
	};
};

const findSoupCountDifferences = (plan, lines) => {
	const differences = [];
	const soupLines = lines.filter((line) =>
		line.endsWith(" Cloud Soup cases checked"),
	);
	if (plan.soup !== undefined) {
		const soup =
			soupLines.length === 1 ? SOUP_CASES_LINE.exec(soupLines[0]) : null;
		if (!soup || Number(soup[1]) !== plan.soup)
			differences.push(
				`Soup cases planned ${plan.soup}, checked ${soup?.[1] ?? "missing unique count"}`,
			);
	} else if (soupLines.length) {
		differences.push("unexpected Cloud Soup case count");
	}
	return differences;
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
		port,
		files = requiredTestFiles(product),
		groupFiles,
		cachedCrossProductTests,
		addressWork,
	} = {},
) => {
	const portFlag = port === undefined ? [] : [`--port=${port}`];
	return [
		{
			name: "unit",
			judge: judgeUnitStep,
			command: process.execPath,
			args: ["--test", "--test-reporter=tap", TEST_CONCURRENCY_FLAG, ...files],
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
			args: ["scripts/check/all/all.mjs", product, "--review-build"],
		},
		{
			name: "addresses",
			browser: true,
			judge: (result) => judgeAddressesStep(result, { plan: addressWork }),
			command: process.execPath,
			args: [
				"tests/browser/shared/support/addresses/run.mjs",
				product,
				"--list-all",
				...portFlag,
			],
		},
	];
};
