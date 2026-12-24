// Project-owned source settings use modules; external readers may require JSON.
// Usage: [--root=<folder>]
import { join } from "node:path";
import { writeOutputReport } from "../../shared/repository/output-lines.mjs";
import { buildCheckContext } from "../../shared/repository/build-check-context.mjs";
import { CHECK_CONTEXT } from "../../shared/config/check-context.mjs";
import { SOURCE_JSON_READERS } from "./settings.mjs";

const RULE = "source-json";
const JSON_EXTENSION = /\.json$/i;
export const checkSourceJson = (
	paths,
	{ sourceFolder, selectedProducts, readerExceptions },
) => {
	const readers = new Map(Object.entries(readerExceptions));
	const findings = [];
	let sourceFiles = 0;
	for (const path of paths) {
		if (!path.startsWith(sourceFolder + "/")) continue;
		sourceFiles++;
		if (!JSON_EXTENSION.test(path) || readers.delete(path)) continue;
		findings.push(`${path}: project-owned JSON belongs in an .mjs module`);
	}
	for (const [path, reader] of readers) {
		const owner = path.split("/")[1];
		if (selectedProducts.includes(owner))
			findings.push(
				`${path}: JSON exception for ${reader} has no file in source`,
			);
	}
	return { findings, sourceFiles };
};

const runSourceJson = (args) => {
	const context = buildCheckContext(args, CHECK_CONTEXT);
	const {
		root,
		sourceFolder,
		selectedProducts,
		listCheckFiles,
		resolveRelativePath,
	} = context;
	const paths = listCheckFiles(join(root, sourceFolder)).map(
		resolveRelativePath,
	);
	const { findings, sourceFiles } = checkSourceJson(paths, {
		sourceFolder,
		selectedProducts,
		readerExceptions: SOURCE_JSON_READERS,
	});

	return writeOutputReport(
		context.buildCheckReport(RULE, findings, [
			[sourceFiles, "source files", "no source files in scope"],
		]),
	);
};

if (import.meta.main) process.exitCode = runSourceJson(process.argv.slice(2));
