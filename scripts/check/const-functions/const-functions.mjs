// Explicit function syntax is reserved for generators.
// Usage: [--root=<folder>]
import { join } from "node:path";
import { CHECK_CONTEXT } from "../../shared/config/check-context.mjs";
import { buildCheckContext } from "../../shared/repository/build-check-context.mjs";
import { writeOutputReport } from "../../shared/repository/output-lines.mjs";
import {
	parseScript,
	readScriptNodes,
} from "../../shared/syntax/read-program.mjs";
import { findFunctionException } from "./find-function-exception.mjs";
import { FUNCTION_SOURCE_FOLDERS } from "./settings.mjs";

const isModule = (name) => name.endsWith(".mjs");
export const checkConstFunctions = (files, folders) => {
	const findings = [];
	let modules = 0;
	for (const { path, source } of files) {
		if (
			!(
				isModule(path) &&
				folders.some((folder) => path.startsWith(folder + "/"))
			)
		)
			continue;
		modules++;
		for (const { node, parent } of readScriptNodes(parseScript(source, path))) {
			if (
				(node.type !== "FunctionDeclaration" &&
					node.type !== "FunctionExpression") ||
				parent?.method ||
				parent?.type === "MethodDefinition" ||
				findFunctionException(node)
			)
				continue;
			findings.push(
				`${path}:${node.loc?.start.line}: ${node.id?.name ?? "function expression"} must use a const arrow`,
			);
		}
	}
	return { findings, modules };
};

const runConstFunctions = (args) => {
	const context = buildCheckContext(args, CHECK_CONTEXT);
	const {
		root,
		listCheckFiles,
		readFileText,
		resolveRelativePath,
		buildCheckReport,
	} = context;
	const paths = FUNCTION_SOURCE_FOLDERS.flatMap((folder) =>
		listCheckFiles(join(root, folder), isModule),
	);
	function* readModules() {
		for (const file of paths)
			yield { path: resolveRelativePath(file), source: readFileText(file) };
	}
	const { findings, modules } = checkConstFunctions(
		readModules(),
		FUNCTION_SOURCE_FOLDERS,
	);
	return writeOutputReport(
		buildCheckReport("const-functions", findings, [
			[modules, "modules", "no script modules were read"],
		]),
	);
};

if (import.meta.main)
	process.exitCode = runConstFunctions(process.argv.slice(2));
