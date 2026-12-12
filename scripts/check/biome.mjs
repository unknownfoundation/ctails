// Check formatting without writing and lint with biome.jsonc; the baseline holds counts by rule and file, and the check refuses increases and requires decreases to lower the baseline. Limit: exchanging one violation for another of the same rule in the same file passes the check, and an increase to the baseline itself requires review of its previous bytes.
//   node scripts/check/biome.mjs [--root=<folder>]
import { spawnSync } from "node:child_process";
import { lstatSync, readFileSync } from "node:fs";
import { join, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { ROOT, rel, report, walk } from "./lib.mjs";
import {
	baselineCounts,
	compareCounts,
	violationCounts,
} from "./biome/judge.mjs";

const CONFIG = "biome.jsonc";
const BASELINE = "scripts/check/biome/baseline.json";
const TOOL = fileURLToPath(
	new URL("../../node_modules/@biomejs/biome/bin/biome", import.meta.url),
);
const ROOT_FILES = [CONFIG, "package.json"];
const DIRECTORIES = ["src", "scripts", "tests"];
const FILE_KIND = /\.(?:m?js|css|json)$/;
const BUFFER_SIZE = 32 * 1024 * 1024;
// The generated frame sample keeps its generator's bytes; the same path is excluded in the Biome settings.
const EXCLUDED = new Set(["tests/frames/cloudsoup.sample.json"]);

function filesIn(folder) {
	return walk(
		join(ROOT, folder),
		(name, path) =>
			FILE_KIND.test(name) &&
			lstatSync(path).isFile() &&
			!EXCLUDED.has(rel(path)),
	).map(rel);
}

function checkFormatAndLint() {
	const expected = new Set([...ROOT_FILES, ...DIRECTORIES.flatMap(filesIn)]);
	const paths = [...ROOT_FILES, ...DIRECTORIES].map((path) => join(ROOT, path));
	const run = spawnSync(
		process.execPath,
		[
			TOOL,
			"check",
			...paths,
			"--config-path=" + join(ROOT, CONFIG),
			"--max-diagnostics=none",
			"--reporter=json",
			"--error-on-warnings",
		],
		{
			cwd: ROOT,
			encoding: "utf8",
			maxBuffer: BUFFER_SIZE,
		},
	);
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
		!summary ||
		!Array.isArray(diagnostics) ||
		summary.unchanged !== expected.size ||
		summary.changed !== 0 ||
		summary.skipped !== 0 ||
		summary.diagnosticsNotPrinted !== 0 ||
		summary.warnings !== 0 ||
		summary.infos !== 0 ||
		summary.errors !== diagnostics.length ||
		run.status !== Number(diagnostics.length > 0)
	) {
		throw new Error(
			`incomplete or inconsistent Biome report: expected ${expected.size} files, exit ${run.status}, ${JSON.stringify(summary)}`,
		);
	}
	for (const { location } of diagnostics) {
		const path = location?.path?.replaceAll(sep, "/");
		if (!expected.has(path))
			throw new Error(`Biome reported an unexpected path: ${path}`);
	}
	const formatFindings = diagnostics
		.filter((diagnostic) => diagnostic.category === "format")
		.map(
			(diagnostic) =>
				`${diagnostic.location.path}: unformatted; run the project formatter`,
		);
	const ruleDiagnostics = diagnostics.filter(
		(diagnostic) => diagnostic.category !== "format",
	);
	return {
		counts: violationCounts(ruleDiagnostics),
		files: summary.unchanged,
		errors: ruleDiagnostics.length,
		formatFindings,
	};
}

try {
	const baseline = baselineCounts(
		JSON.parse(readFileSync(join(ROOT, BASELINE), "utf8")),
	);
	const { counts, files, errors, formatFindings } = checkFormatAndLint();
	console.log(
		`Biome: ${files} files checked, ${errors} rule errors against baseline`,
	);
	report(
		"biome",
		[...formatFindings, ...compareCounts(baseline, counts)],
		[
			[files, "authored files", "lint must read source files"],
			[errors, "rule errors"],
		],
	);
} catch (error) {
	console.error(`biome: execution failed: ${error.message}`);
	process.exitCode = 2;
}
