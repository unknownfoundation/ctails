// Keep source and test text files within the same line budget.
// Usage: [--root=<folder>]
import { join } from "node:path";
import { writeOutputReport } from "../../shared/repository/output-lines.mjs";
import { buildCheckContext } from "../../shared/repository/build-check-context.mjs";
import { CHECK_CONTEXT } from "../../shared/config/check-context.mjs";
import { REPOSITORY_LAYOUT } from "../../shared/config/repository-layout.mjs";
import { MAXIMUM_FILE_LINES } from "./settings.mjs";
import { checkHeldSourceFindings } from "../source-rules/check-held-source-findings.mjs";
import { measureFileLines } from "./measure-file-lines.mjs";

const RULE = "file-length";
export const checkFileLength = (files, maximumLines) => {
	const observations = [];
	let textFiles = 0;

	for (const { path, bytes } of files) {
		const lines = measureFileLines(bytes);
		if (lines === null) continue;
		textFiles++;
		if (lines <= maximumLines) continue;
		observations.push({
			path,
			subject: `${lines} lines`,
			message: `${path}:${maximumLines + 1}: ${lines} lines; keep each file at or below ${maximumLines}`,
		});
	}
	return { observations, textFiles };
};

const runFileLength = (args) => {
	const context = buildCheckContext(args, CHECK_CONTEXT);
	const { root, listCheckFiles, readBytes, resolveRelativePath } = context;
	const files = [
		REPOSITORY_LAYOUT.sourceFolder,
		REPOSITORY_LAYOUT.siteTests,
	].flatMap((folder) => listCheckFiles(join(root, folder)));
	function* readFiles() {
		for (const file of files)
			yield { path: resolveRelativePath(file), bytes: readBytes(file) };
	}
	const { observations, textFiles } = checkFileLength(
		readFiles(),
		MAXIMUM_FILE_LINES,
	);
	const findings = [];
	checkHeldSourceFindings(RULE, observations, {
		findings,
		baseline: {
			context,
			baselineFile: CHECK_CONTEXT.baselineFile,
			options: { repositoryWide: true },
		},
	});
	return writeOutputReport(
		context.buildCheckReport(RULE, findings, [
			[textFiles, "text files", "no source or test text files in scope"],
		]),
	);
};

if (import.meta.main) process.exitCode = runFileLength(process.argv.slice(2));
