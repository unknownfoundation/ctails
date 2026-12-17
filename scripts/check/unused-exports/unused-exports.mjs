// A copied fixture or generated import needs exact evidence where Knip cannot see its caller.
import {
	writeOutputLine,
	writeProblemLine,
} from "../../shared/repository/output-lines.mjs";
import { COMMAND_PATHS } from "../../shared/config/runner-paths.mjs";
import { spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { SOURCE_FOLDER, SITES } from "../../../src/sites.mjs";
import { findSourceRecordModule } from "../../shared/records/find-source-record.mjs";

const tool = fileURLToPath(
	new URL(COMMAND_PATHS.unusedExportDetectorEntry, import.meta.url),
);
const config = fileURLToPath(
	new URL(COMMAND_PATHS.relativeExportRulesFile, import.meta.url),
);
const baselineFile = new URL(
	COMMAND_PATHS.relativeToolBaselineFile,
	import.meta.url,
);
const issueKinds = ["files", "exports", "nsExports"];
const generatedCallers = new Map([
	[COMMAND_PATHS.runnersMutateDefaultExport, COMMAND_PATHS.runnersMutateModule],
	[COMMAND_PATHS.sourceRegistryExport, COMMAND_PATHS.sourceBuildRegistryModule],
	[COMMAND_PATHS.sourceFolderExport, COMMAND_PATHS.sourceBuildRegistryModule],
	[COMMAND_PATHS.familyFolderExport, COMMAND_PATHS.sourceBuildRegistryModule],
	[COMMAND_PATHS.dataFolderExport, COMMAND_PATHS.sourceBuildRegistryModule],
	...Object.values(SITES).map(({ scripts }) => [
		scripts.entry + ":startPage",
		COMMAND_PATHS.productBundleModule,
	]),
	[
		COMMAND_PATHS.tableBrowserEntryExport,
		COMMAND_PATHS.cloudforestPagesRenderPagesModule,
	],
	[COMMAND_PATHS.soundEntryExport, COMMAND_PATHS.soundBundleModule],
	[COMMAND_PATHS.pressEntryExport, COMMAND_PATHS.soundBundleModule],
	[
		COMMAND_PATHS.fixtureBrowserWaitExport,
		COMMAND_PATHS.unitTestsLibReviewRunnersTestModule,
	],
	[
		COMMAND_PATHS.fixtureBrowserViewsExport,
		COMMAND_PATHS.unitTestsLibReviewRunnersTestModule,
	],
	[
		COMMAND_PATHS.fixtureBrowserExport,
		COMMAND_PATHS.unitTestsLibReviewRunnersTestModule,
	],
]);

const readSource = (file) =>
	readFileSync(new URL("../../../" + file, import.meta.url), "utf8");

const hasHiddenCaller = ({ file, kind, name }, readFileText) => {
	if (kind === "exports") return generatedCallers.has(file + ":" + name);
	return (
		kind === "files" &&
		file.startsWith(SOURCE_FOLDER + "/") &&
		file.endsWith(".mjs") &&
		findSourceRecordModule(readFileText(file))
	);
};

const readReportedIssues = (issues, { writeLine, readFileText }) => {
	const counts = Object.fromEntries(issueKinds.map((kind) => [kind, 0]));
	const exports = new Set();
	for (const issue of issues) {
		if (typeof issue.file !== "string")
			throw new Error("Knip issue has no file");
		for (const kind of issueKinds) {
			if (!Array.isArray(issue[kind]))
				throw new Error("Knip issue has no " + kind + " inventory");
			for (const finding of issue[kind]) {
				if (
					hasHiddenCaller(
						{ file: issue.file, kind, name: finding.name },
						readFileText,
					)
				)
					continue;
				writeLine(
					issue.file +
						":" +
						(finding.line ?? 1) +
						": " +
						kind +
						": " +
						finding.name,
				);
				if (kind !== "files")
					exports.add(JSON.stringify([kind, issue.file, finding.name]));
				counts[kind]++;
			}
		}
	}
	return { counts, exports };
};

const checkHeldExports = (exports, baseline, writeProblem) => {
	let findings = 0;
	const heldExports = new Set(
		baseline.heldExports.map(([kind, file, name, reason]) => {
			if (!(reason && ["exports", "nsExports"].includes(kind)))
				throw new Error("Invalid held export: " + name);

			return JSON.stringify([kind, file, name]);
		}),
	);
	for (const entry of exports)
		if (!heldExports.has(entry)) {
			findings++;
			writeProblem("new unused export: " + entry);
		}
	for (const entry of heldExports)
		if (!exports.has(entry)) {
			findings++;
			writeProblem("held export is absent: " + entry + "; lower the baseline");
		}
	return findings;
};

const checkIssueCounts = (counts, baseline, writeProblem) => {
	let findings = 0;
	for (const kind of issueKinds) {
		if (!Number.isSafeInteger(baseline[kind]) || baseline[kind] < 0)
			throw new Error("Invalid Knip baseline: " + kind);
		if (counts[kind] !== baseline[kind]) {
			findings++;
			writeProblem(
				kind +
					": " +
					counts[kind] +
					" findings; baseline " +
					baseline[kind] +
					(counts[kind] < baseline[kind]
						? "; lower the baseline"
						: "; fix new findings"),
			);
		}
	}
	return findings;
};

export const checkUnusedExports = (
	run,
	baseline,
	{ writeLine, writeProblem, readFileText = readSource },
) => {
	if (run.stderr) writeProblem(run.stderr.trimEnd());
	if (run.error || run.signal || ![0, 1].includes(run.status))
		throw new Error(
			"Knip execution failed: " +
				(run.error?.message ?? run.signal ?? run.status),
		);
	const { issues } = JSON.parse(run.stdout);
	if (!Array.isArray(issues))
		throw new Error("Knip returned no issue inventory");
	const { counts, exports } = readReportedIssues(issues, {
		writeLine,
		readFileText,
	});
	if (
		run.status !==
		Number(
			issues.some((issue) => issueKinds.some((kind) => issue[kind].length > 0)),
		)
	)
		throw new Error("Knip exit differs from its findings");
	const findings =
		checkHeldExports(exports, baseline, writeProblem) +
		checkIssueCounts(counts, baseline, writeProblem);
	writeLine(
		"unused: " +
			JSON.stringify(counts) +
			", " +
			findings +
			" baseline mismatches, Knip exit " +
			run.status,
	);
	return Number(findings > 0);
};

if (import.meta.main) {
	try {
		const baseline = JSON.parse(readFileSync(baselineFile, "utf8")).unused;
		const result = spawnSync(
			process.execPath,
			[tool, "--config", config, "--reporter", "json", "--no-progress"],
			{
				encoding: "utf8",
				maxBuffer: COMMAND_PATHS.maxCommandOutput,
			},
		);
		process.exitCode = checkUnusedExports(result, baseline, {
			writeLine: writeOutputLine,
			writeProblem: writeProblemLine,
		});
	} catch (error) {
		writeProblemLine("unused: execution failed: " + error.message);
		process.exitCode = 2;
	}
}
