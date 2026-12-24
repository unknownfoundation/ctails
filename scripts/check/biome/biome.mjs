// Keep existing formatter and lint debt visible by file and rule, with no silent increase.
// Usage: [--root=<folder>]
import {
	writeOutputLine,
	writeProblemLine,
	writeOutputReport,
} from "../../shared/repository/output-lines.mjs";
import {
	BASELINE,
	BUNDLE_SETTINGS_FILE,
	CONFIG,
	DIRECTORIES,
	FILE_KIND,
	FRAME_SAMPLE,
	ROOT_FILES,
	TOOL_ENTRY,
} from "./settings.mjs";
import { buildCheckContext } from "../../shared/repository/build-check-context.mjs";
import { CHECK_CONTEXT } from "../../shared/config/check-context.mjs";
import {
	BROWSER_LEVEL,
	requireBrowserLevel,
} from "../../shared/config/bundles.mjs";
import { spawnSync } from "node:child_process";
import { lstatSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join, sep } from "node:path";
import { fileURLToPath } from "node:url";
import {
	countBaselineViolations,
	checkCounts,
	countViolations,
} from "./check-biome-findings.mjs";

const TOOL = fileURLToPath(new URL(TOOL_ENTRY, import.meta.url));
const readSettings = createRequire(import.meta.url);

const readBrowserLevel = (root) =>
	root === CHECK_CONTEXT.root
		? BROWSER_LEVEL
		: readSettings(join(root, BUNDLE_SETTINGS_FILE)).BROWSER_LEVEL;
const readBaseline = (root) =>
	JSON.parse(readFileSync(join(root, BASELINE), "utf8")).biome;
const isPhysicalFile = (file) => lstatSync(file).isFile();
const runFormatAndLint = (args, root) =>
	spawnSync(process.execPath, [TOOL, ...args], {
		cwd: root,
		encoding: "utf8",
		maxBuffer: CHECK_CONTEXT.maxCheckOutput,
	});

const readExpectedFiles = (context, isFile) => {
	const { root, resolveRelativePath, listCheckFiles } = context;
	const readFilesInFolder = (folder) =>
		listCheckFiles(
			join(root, folder),
			(name, path) =>
				FILE_KIND.test(name) &&
				isFile(path) &&
				!FRAME_SAMPLE.test(resolveRelativePath(path)),
		).map(resolveRelativePath);
	return new Set([
		...ROOT_FILES,
		...listCheckFiles(
			root,
			(name, path) => name.endsWith(".mjs") && dirname(path) === root,
		).map(resolveRelativePath),
		...DIRECTORIES.flatMap(readFilesInFolder),
	]);
};

const checkFormatAndLint = (run, expectedFiles) => {
	if (run.error || run.signal || ![0, 1].includes(run.status)) {
		throw new Error(
			`Biome execution failed: ${run.error?.message ?? run.signal ?? run.status}`,
		);
	}

	let result;

	try {
		result = JSON.parse(run.stdout);
	} catch (error) {
		throw new Error(
			`Biome did not return a lint report (exit ${run.status}): ${run.stderr.trim()}`,
			{ cause: error },
		);
	}

	const { summary, diagnostics } = result;

	if (
		!(summary && Array.isArray(diagnostics)) ||
		summary.unchanged !== expectedFiles.size ||
		summary.changed !== 0 ||
		summary.skipped !== 0 ||
		summary.diagnosticsNotPrinted !== 0 ||
		summary.warnings !== 0 ||
		summary.infos !== 0 ||
		summary.errors !== diagnostics.length ||
		run.status !== Number(diagnostics.length > 0)
	) {
		throw new Error(
			`incomplete or inconsistent Biome report: expected ${expectedFiles.size} files, exit ${run.status}, ${JSON.stringify(summary)}`,
		);
	}
	for (const { location } of diagnostics) {
		const path = location?.path?.replaceAll(sep, "/");
		if (!expectedFiles.has(path))
			throw new Error(`Biome reported an unexpected path: ${path}`);
	}

	const presentationFindings = [];
	const ruleDiagnostics = [];

	for (const diagnostic of diagnostics) {
		const { category, location } = diagnostic;
		if (category === "format")
			presentationFindings.push(
				`${location.path}: unformatted; run the project formatter`,
			);
		else if (category === "assist/source/useSortedKeys")
			presentationFindings.push(
				`${location.path}: unsorted tool configuration keys`,
			);
		else ruleDiagnostics.push(diagnostic);
	}

	return {
		counts: countViolations(ruleDiagnostics),
		files: summary.unchanged,
		errors: ruleDiagnostics.length,
		presentationFindings,
	};
};

export const runBiome = (
	context,
	{
		readLevel = readBrowserLevel,
		readBaselineRows = readBaseline,
		isFile = isPhysicalFile,
		formatAndLint = runFormatAndLint,
	} = {},
) => {
	const { root, buildCheckReport } = context;
	const browserLevel = requireBrowserLevel(readLevel(root));
	const baseline = countBaselineViolations(readBaselineRows(root));
	const expectedFiles = readExpectedFiles(context, isFile);
	const paths = [...expectedFiles].map((path) => join(root, path));
	const args = [
		"check",
		...paths,
		"--config-path=" + join(root, CONFIG),
		"--max-diagnostics=none",
		"--reporter=json",
		"--error-on-warnings",
		"--skip=source/organizeImports",
		...(browserLevel === "esnext" ? ["--skip=suspicious/useBaseline"] : []),
	];
	const { counts, files, errors, presentationFindings } = checkFormatAndLint(
		formatAndLint(args, root),
		expectedFiles,
	);
	return {
		summary: `Biome: ${files} files checked, ${errors} rule errors against baseline`,
		report: buildCheckReport(
			"biome",
			[...presentationFindings, ...checkCounts(baseline, counts)],
			[
				[files, "authored files", "lint must read source files"],
				[errors, "rule errors"],
			],
		),
	};
};

if (import.meta.main) {
	const context = buildCheckContext(process.argv.slice(2), CHECK_CONTEXT);
	try {
		const { summary, report } = runBiome(context);
		writeOutputLine(summary);
		process.exitCode = writeOutputReport(report);
	} catch (error) {
		writeProblemLine(`biome: execution failed: ${error.message}`);
		process.exitCode = 2;
	}
}
