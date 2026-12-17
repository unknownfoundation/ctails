// Hold the duplicate share and clone identities so a substitution cannot hide behind an unchanged count.
import {
	writeOutputLine,
	writeProblemLine,
} from "../../shared/repository/output-lines.mjs";
import { REPORT_FOLDERS } from "../../shared/config/report-folders.mjs";
import { COMMAND_PATHS } from "../../shared/config/runner-paths.mjs";
import { outputFolder } from "./settings.mjs";
import { spawnSync } from "node:child_process";
import { readFileSync, rmSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { buildSourceFileReader } from "../../../src/shared/build/source-files.mjs";
import { listFileEntries } from "../../shared/repository/source-entries.mjs";
import { findSourceRecordModule } from "../../shared/records/find-source-record.mjs";

import {
	readCloneIdentities,
	checkCloneIdentities,
} from "./find-duplicate-fragments.mjs";
import { resolveReportPath } from "../../shared/repository/report-run.mjs";

const tool = fileURLToPath(
	new URL(COMMAND_PATHS.duplicateDetectorEntry, import.meta.url),
);
const root = fileURLToPath(new URL("../../../", import.meta.url));
const readDuplicateReportPath = () =>
	resolveReportPath(
		fileURLToPath(
			new URL(
				"../../../" + outputFolder + COMMAND_PATHS.cloneReceiptSuffix,
				import.meta.url,
			),
		),
		{ site: root, folder: REPORT_FOLDERS.checks },
	);
const runDuplicateDetector = (reportFile) => {
	const { threshold, ignore } = JSON.parse(
		readFileSync(
			new URL(COMMAND_PATHS.relativeDuplicateRulesFile, import.meta.url),
			"utf8",
		),
	);
	const baseline = JSON.parse(
		readFileSync(
			new URL(COMMAND_PATHS.relativeToolBaselineFile, import.meta.url),
			"utf8",
		),
	).duplicates;
	if (
		!Number.isFinite(threshold) ||
		threshold < 0 ||
		!Number.isSafeInteger(baseline.clones) ||
		baseline.clones < 0
	) {
		throw new Error("Invalid duplication baseline");
	}
	const recordSources = buildSourceFileReader(root);
	const recordFiles = [...listFileEntries("src", recordSources.entries)]
		.filter(
			({ path }) =>
				path.endsWith(".mjs") &&
				findSourceRecordModule(recordSources.read(path, "utf8")),
		)
		.map(({ path }) => path);

	rmSync(reportFile, { force: true });
	const run = spawnSync(
		process.execPath,
		[
			tool,
			"--config",
			COMMAND_PATHS.duplicateRulesFile,
			"--ignore",
			[...ignore, ...recordFiles].join(","),
			"--output",
			outputFolder,
		],
		{
			encoding: "utf8",
			maxBuffer: COMMAND_PATHS.maxCommandOutput,
		},
	);
	if (run.stdout) writeOutputLine(run.stdout.trimEnd());
	if (run.stderr) writeProblemLine(run.stderr.trimEnd());
	if (run.error || run.signal || ![0, 1].includes(run.status))
		throw new Error(
			"Duplicate detector execution failed: " +
				(run.error?.message ?? run.signal ?? run.status),
		);
	const report = JSON.parse(readFileSync(reportFile, "utf8"));
	return checkDuplicateReport(run.status, report, {
		root,
		threshold,
		baseline,
		writeLine: writeOutputLine,
		writeProblem: writeProblemLine,
	});
};

export const checkDuplicateReport = (
	status,
	report,
	{
		root: repositoryRoot,
		threshold,
		baseline,
		writeLine,
		writeProblem,
		readText,
	},
) => {
	const { sources, clones, percentage } = report.statistics?.total ?? {};
	if (
		!Number.isSafeInteger(sources) ||
		sources <= 0 ||
		!Number.isSafeInteger(clones) ||
		!Array.isArray(report.duplicates) ||
		report.duplicates.length !== clones ||
		!Number.isFinite(percentage)
	) {
		throw new Error("Incomplete duplication report");
	}
	if (status !== Number(percentage > threshold))
		throw new Error("Duplication detector exit does not match its threshold");
	if (clones !== baseline.clones)
		writeProblem(
			"Clones: " +
				clones +
				"; baseline " +
				baseline.clones +
				(clones < baseline.clones
					? "; lower the baseline"
					: "; fix new clones"),
		);
	const identityFindings = baseline.heldClones
		? checkCloneIdentities(
				baseline.heldClones,
				readCloneIdentities(repositoryRoot, report.duplicates, readText),
			)
		: [];
	for (const finding of identityFindings) writeProblem(finding);
	const findings =
		Number(clones !== baseline.clones) +
		Number(percentage > threshold) +
		identityFindings.length;
	writeLine(
		"duplicates: " +
			sources +
			" sources, " +
			clones +
			" clones, " +
			percentage +
			"% duplicated, " +
			findings +
			" baseline mismatches, tool exit " +
			status,
	);
	return Number(findings > 0);
};

if (import.meta.main) {
	const reportFile = readDuplicateReportPath();
	try {
		process.exitCode = runDuplicateDetector(reportFile);
	} catch (error) {
		writeProblemLine("duplicates: execution failed: " + error.message);
		process.exitCode = 2;
	}
}
