// Validates each content file against the schema beside it and reports violations.
// Products: feature schemas
// Usage: [<site>] [--root=<folder>]
import { readProductRecordValue } from "../../../src/shared/build/source-record.mjs";
import { writeOutputReport } from "../../shared/repository/output-lines.mjs";
import { COMMAND_PATHS } from "../check-policies/settings.mjs";
import { SHARED_PATHS } from "../../shared/config/command-paths.mjs";
import { MAX_PER_FILE } from "./settings.mjs";
import { REPOSITORY_LAYOUT } from "../../shared/config/repository-layout.mjs";
import { buildCheckContext } from "../../shared/repository/build-check-context.mjs";
import { CHECK_CONTEXT } from "../../shared/config/check-context.mjs";
import { join, basename } from "node:path";
import { checkRecord, SchemaError } from "../../../src/shared/build/schema.mjs";
import { buildSourceFileReader } from "../../../src/shared/build/source-files.mjs";

const ANNOTATIONS = ["$comment"];

const JSON_EXTENSION = /\.mjs$/;

const readSourceCount = (root) =>
	buildSourceFileReader(root).countReads(CHECK_CONTEXT.authoredRoots);

const readSchemaFindings = (
	file,
	{ hasPath, readFileText, resolveRelativePath },
) => {
	const schema = file.replace(JSON_EXTENSION, SHARED_PATHS.schemaSuffix);
	const path = resolveRelativePath(file);
	if (!hasPath(schema))
		return [`${path}: no schema beside it (${basename(schema)})`];

	try {
		return checkRecord(
			JSON.parse(readFileText(schema)),
			readProductRecordValue(readFileText(file), file),
			{ root: basename(file), ignore: ANNOTATIONS },
		).map((finding) => `${path}: ${finding}`);
	} catch (error) {
		if (!(error instanceof SchemaError)) throw error;
		return [`${resolveRelativePath(schema)}: ${error.findings.join("; ")}`];
	}
};

export const runSchemas = (context, countSourceFiles = readSourceCount) => {
	const {
		root,
		selectedProducts,
		selectedProduct,
		resolveRelativePath,
		listCheckFiles,
		formatCheckSummary,
	} = context;
	const findings = [];
	const omittedRecords = [];
	const excess = [];
	let filesRead = 0;
	for (const product of selectedProducts) {
		for (const filePath of listCheckFiles(
			join(
				root,
				REPOSITORY_LAYOUT.sourceFolder,
				product,
				REPOSITORY_LAYOUT.configurationFolder,
				"records",
				COMMAND_PATHS.contentFolder,
			),
			(fileName) =>
				fileName.endsWith(".mjs") &&
				!fileName.endsWith(SHARED_PATHS.schemaSuffix),
		)) {
			filesRead++;
			const details = readSchemaFindings(filePath, context);
			findings.push(...details.slice(0, MAX_PER_FILE));
			const remainingFindings = details.slice(MAX_PER_FILE);
			if (remainingFindings.length) {
				omittedRecords.push(...remainingFindings);
				excess.push(
					`${resolveRelativePath(filePath)}: and ${remainingFindings.length} more`,
				);
			}
		}
	}
	const reads = [[filesRead, "content files", "no app holds a content/ file"]];
	const summary = formatCheckSummary(
		"schemas",
		[...findings, ...omittedRecords],
		{
			reads,
			reportOptions: {
				scope: selectedProduct,
				sourceFiles: countSourceFiles(root),
			},
		},
	);
	const details = omittedRecords.length
		? formatCheckSummary("schemas", [...findings, ...excess], {
				reads,
				reportOptions: { scope: selectedProduct },
			})
		: summary;
	return {
		code: summary.code,
		lines: [...details.lines.slice(0, -1), summary.lines.at(-1)],
	};
};

if (import.meta.main) {
	const context = buildCheckContext(process.argv.slice(2), CHECK_CONTEXT);
	process.exitCode = writeOutputReport(runSchemas(context));
}
