// Keep source and test text files within the same line budget.
// Usage: [--root=<folder>]
import { join } from "node:path";
import { writeOutputReport } from "../../shared/repository/output-lines.mjs";
import { buildCheckContext } from "../../shared/repository/build-check-context.mjs";
import { CHECK_CONTEXT } from "../../shared/config/check-context.mjs";
import { REPOSITORY_LAYOUT } from "../../shared/config/repository-layout.mjs";
import { FILE_LENGTH_EXCEPTIONS, MAXIMUM_FILE_LINES } from "./settings.mjs";
import { measureFileLines } from "./measure-file-lines.mjs";
import { isConvertedRecordPath } from "../../shared/config/product-features.mjs";
import { findSourceRecordModule } from "../../shared/records/find-source-record.mjs";
import { RECORD_SCHEMA_SUFFIX } from "../../../src/shared/build/source-files.mjs";

const RULE = "file-length";

export const checkFileLength = (files, maximumLines, exceptions = {}) => {
	const observations = [];
	const remainingExceptions = new Set(Object.keys(exceptions));
	let textFiles = 0;

	for (const { path, bytes } of files) {
		if (
			isConvertedRecordPath(path) &&
			(path.endsWith(RECORD_SCHEMA_SUFFIX) ||
				findSourceRecordModule(bytes.toString("utf8")))
		)
			continue;
		const lines = measureFileLines(bytes);
		if (lines === null) continue;
		textFiles++;
		if (lines <= maximumLines) continue;
		if (remainingExceptions.delete(path) && exceptions[path].lines === lines)
			continue;
		observations.push({
			path,
			subject: `${lines} lines`,
			message: `${path}:${maximumLines + 1}: ${lines} lines; keep each file at or below ${maximumLines}`,
		});
	}
	for (const path of remainingExceptions)
		observations.push({
			path,
			subject: "stale exception",
			message: `${path}: file-length exception is stale; remove it unless the file exceeds ${maximumLines} lines`,
		});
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
		FILE_LENGTH_EXCEPTIONS,
	);
	const findings = observations.map(({ message }) => message);
	return writeOutputReport(
		context.buildCheckReport(RULE, findings, [
			[textFiles, "text files", "no source or test text files in scope"],
		]),
	);
};

if (import.meta.main) process.exitCode = runFileLength(process.argv.slice(2));
