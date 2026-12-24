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
const issueKinds = ["files", "exports", "nsExports"];
const generatedCallers = new Map([
	[COMMAND_PATHS.runnersMutateDefaultExport, COMMAND_PATHS.runnersMutateModule],
	[COMMAND_PATHS.sourceRegistryExport, COMMAND_PATHS.sourceBuildRegistryModule],
	[COMMAND_PATHS.sourceFolderExport, COMMAND_PATHS.sourceBuildRegistryModule],
	[COMMAND_PATHS.familyFolderExport, COMMAND_PATHS.sourceBuildRegistryModule],
	[COMMAND_PATHS.dataFolderExport, COMMAND_PATHS.sourceBuildRegistryModule],
	...Object.values(SITES).map(({ scripts }) => [
		`${scripts.entry}:startPage`,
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
		COMMAND_PATHS.reviewRunnerFixtureModule,
	],
	[
		COMMAND_PATHS.fixtureBrowserViewsExport,
		COMMAND_PATHS.reviewRunnerFixtureModule,
	],
	[COMMAND_PATHS.fixtureBrowserExport, COMMAND_PATHS.reviewRunnerFixtureModule],
]);

const readSource = (file) =>
	readFileSync(new URL(`../../../${file}`, import.meta.url), "utf8");

const hasHiddenCaller = ({ file, kind, name }, readFileText) => {
	if (kind === "exports") return generatedCallers.has(`${file}:${name}`);
	return (
		kind === "files" &&
		file.startsWith(`${SOURCE_FOLDER}/`) &&
		file.endsWith(".mjs") &&
		findSourceRecordModule(readFileText(file))
	);
};

const readReportedIssues = (issues, { writeLine, readFileText }) => {
	const counts = Object.fromEntries(issueKinds.map((kind) => [kind, 0]));
	for (const issue of issues) {
		if (typeof issue.file !== "string")
			throw new Error("Knip issue has no file");
		for (const kind of issueKinds) {
			if (!Array.isArray(issue[kind]))
				throw new Error(`Knip issue has no ${kind} inventory`);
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
				counts[kind]++;
			}
		}
	}
	return counts;
};

export const checkUnusedExports = (
	run,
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
	const counts = readReportedIssues(issues, {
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
	const findings = Object.values(counts).reduce(
		(total, count) => total + count,
		0,
	);
	writeLine(
		"unused: " +
			JSON.stringify(counts) +
			", " +
			findings +
			" findings, Knip exit " +
			run.status,
	);
	return Number(findings > 0);
};

if (import.meta.main) {
	try {
		const result = spawnSync(
			process.execPath,
			[tool, "--config", config, "--reporter", "json", "--no-progress"],
			{
				encoding: "utf8",
				maxBuffer: COMMAND_PATHS.maxCommandOutput,
			},
		);
		process.exitCode = checkUnusedExports(result, {
			writeLine: writeOutputLine,
			writeProblem: writeProblemLine,
		});
	} catch (error) {
		writeProblemLine(`unused: execution failed: ${error.message}`);
		process.exitCode = 2;
	}
}
