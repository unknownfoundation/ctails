// Every site has one look across browser color-scheme preferences.
// Usage: [--root=<folder>]
import { join } from "node:path";
import { CHECK_CONTEXT } from "../../shared/config/check-context.mjs";
import { buildCheckContext } from "../../shared/repository/build-check-context.mjs";
import { writeOutputReport } from "../../shared/repository/output-lines.mjs";

const SOURCE_TEXT = /\.(?:css|html|js|json|mjs|svg|txt)$/;
const SCHEME_PREFERENCE = /\bprefers-color-scheme\b/i;

export const findColorSchemeLines = (text) => {
	const matchedLines = [];
	for (const [index, line] of text.split("\n").entries())
		if (SCHEME_PREFERENCE.test(line)) matchedLines.push(index + 1);
	return matchedLines;
};

export const runColorSchemeCheck = (context) => {
	const {
		root,
		sourceFolder,
		listCheckFiles,
		readFileText,
		resolveRelativePath,
	} = context;
	const files = listCheckFiles(join(root, sourceFolder), (name) =>
		SOURCE_TEXT.test(name),
	);
	const findings = [];
	for (const file of files)
		for (const line of findColorSchemeLines(readFileText(file)))
			findings.push(
				`${resolveRelativePath(file)}:${line}: remove prefers-color-scheme to keep one look`,
			);
	return context.buildCheckReport("prefers-color-scheme", findings, [
		[files.length, "files", "no source files were read"],
	]);
};

if (import.meta.main)
	process.exitCode = writeOutputReport(
		runColorSchemeCheck(
			buildCheckContext(process.argv.slice(2), CHECK_CONTEXT),
		),
	);
