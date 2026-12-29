// Enforce strict JavaScript diagnostics as files become active and require intact compiler evidence in every root.
// Usage: [--root=<folder>]
import {
	writeOutputLine,
	writeProblemLine,
} from "../../shared/repository/output-lines.mjs";
import { EXACT_PACKAGE_VERSION, TYPE_COMPILER } from "./type-compiler.mjs";
import { REPOSITORY_LAYOUT } from "../../shared/config/repository-layout.mjs";
import { REPOSITORY_SCRATCH } from "../../shared/config/repository-scratch.mjs";
import { COMMAND_PATHS } from "../check-policies/settings.mjs";
import "../../shared/require-node-version.mjs";
import { globSync, mkdtempSync, realpathSync, rmSync } from "node:fs";
import { isAbsolute, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import {
	CHECK_POLICIES,
	readCheckPolicy,
} from "../check-policies/read-check-policy.mjs";
import { readRootRecord } from "./read-root-inputs.mjs";
import { isRecord } from "../../../src/shared/is-record.mjs";
import {
	readInstallation,
	requireCompilerResult,
	runCompiler,
} from "./run-compiler.mjs";
import {
	checkRoot,
	DIAGNOSTIC,
	IMPLICIT_ANY_CODES,
	INDENTED_DIAGNOSTIC_CONTINUATION,
} from "./check-root.mjs";
import { readScope } from "./read-scope.mjs";
import { CHECK_READER } from "../../shared/config/check-reader.mjs";
import { resolveScratchParent } from "../../shared/repository/repository-scratch.mjs";
import { REPORT_FOLDERS } from "../../shared/config/report-folders.mjs";
import {
	buildReportRun,
	writeReport,
} from "../../shared/repository/report-run.mjs";

const SOURCE_GLOB = /^(?:[\w-]+\/)+(?:\*\/\*\.mjs|\*\*\/\*\.mjs|\*\.mjs)$/;

const PROJECT_ROOT = resolve(
	fileURLToPath(new URL("../../../", import.meta.url)),
);

/** @param {string} root */
const openCompilerScratch = (root) =>
	mkdtempSync(
		join(
			resolveScratchParent(root, REPOSITORY_SCRATCH),
			COMMAND_PATHS.compilerScratchPrefix,
		),
	);

/** @param {string} scratch */
const closeCompilerScratch = (scratch) =>
	rmSync(scratch, { recursive: true, force: true });

/** @param {{stdout: string, stderr: string}} streams */
const writeCompilerStream = ({ stdout, stderr }) => {
	if (stdout) process.stdout.write(stdout);
	if (stderr) process.stderr.write(stderr);
};

/** @param {string[]} args @param {(path: string) => string} realPath */
const readTypeRoot = (args, realPath) => {
	const rootArg = args.find((arg) => arg.startsWith("--root="));
	const rootPath = rootArg?.slice("--root=".length);

	if (rootArg && !(rootPath && isAbsolute(rootPath)))
		throw new Error("--root needs an absolute folder");

	return realPath(rootPath ?? PROJECT_ROOT);
};

/** @param {string} root @param {string[]} roots @param {CompilerFiles & {compile: CompileStage}} inputs */
const readCompilerForRoots = (root, roots, { compile, realPath, readText }) => {
	try {
		return readInstallation(root, TYPE_COMPILER, {
			compile,
			realPath,
			readText,
		});
	} catch (error) {
		throw new Error(
			(error instanceof Error ? error.message : error) +
				". Unassessed compiler roots: " +
				roots.join(", "),
			{ cause: error },
		);
	}
};

/** @param {string} root @param {unknown[]} sources */
const expandSources = (root, sources) =>
	sources.flatMap((source) => {
		if (!(typeof source === "string" && SOURCE_GLOB.test(source)))
			return [source];
		const selected = globSync(source, { cwd: root }).sort();
		return selected.length ? selected : [source];
	});

/** @param {string} root @param {string} file */
export const readConfiguration = (
	root,
	file,
	{ realPath = realpathSync, readPolicy = readCheckPolicy } = {},
) => {
	try {
		const path = join(root, file);
		if (realPath(path) !== path)
			throw new Error(`Cannot read a linked root record: ${file}`);
		const value = readPolicy(path).default;
		if (!isRecord(value)) throw new Error(`Expected an object at ${path}`);
		if (!Array.isArray(value.roots)) return value;
		return {
			...value,
			roots: value.roots.map((rootRecord) => {
				if (!(isRecord(rootRecord) && Array.isArray(rootRecord.files)))
					return rootRecord;
				return {
					...rootRecord,
					files: expandSources(root, rootRecord.files),
				};
			}),
		};
	} catch (error) {
		throw new Error(
			"Cannot read compiler configuration " +
				file +
				": " +
				(error instanceof Error ? error.message : error) +
				". Compiler roots, source ownership and diagnostics unassessed.",
			{ cause: error },
		);
	}
};

/** @typedef {{isFile?: (path: string) => boolean, realPath?: typeof realpathSync, readText?: (path: string) => string, write?: typeof import("node:fs").writeFileSync}} CompilerFiles */
/** @typedef {{root: string, environment: "node" | "dom", imported: string[]}} ScopeReceipt */
/** @typedef {(args: string[], stage: string, receipt?: ScopeReceipt) => ReturnType<typeof requireCompilerResult>} CompileStage */
/**
 * @typedef {{
 *   realPath?: (path: string) => string,
 *   readConfig?: typeof readConfiguration,
 *   scopeInputs?: Parameters<typeof readScope>[2],
 *   inputFiles?: CompilerFiles,
 *   compile?: typeof runCompiler,
 *   openScratch?: (root: string) => string,
 *   closeScratch?: (scratch: string) => void,
 *   writeLine?: (line: string) => void,
 *   writeProblem?: (problem: string) => void,
 *   writeStreams?: typeof writeCompilerStream
 * }} TypeCheckInputs
 */

/**
 * @param {Record<string, unknown>} manifest
 * @param {Record<string, unknown>} lock
 */
export const checkTypePackageContract = (manifest, lock) => {
	const findings = [];
	const packages = isRecord(lock.packages) ? lock.packages : {};
	const mainPackage = isRecord(packages[""]) ? packages[""] : {};
	const lockedPins = isRecord(mainPackage.devDependencies)
		? mainPackage.devDependencies
		: {};
	const pins = isRecord(manifest.devDependencies)
		? manifest.devDependencies
		: {};
	const runtime = isRecord(manifest.dependencies) ? manifest.dependencies : {};
	const { compiler, node, undici } = TYPE_COMPILER.packages;
	for (const name of [compiler, node]) {
		const pin = pins[name];
		const entry = packages[TYPE_COMPILER.packagePrefix + name];
		if (
			typeof pin !== "string" ||
			!EXACT_PACKAGE_VERSION.test(pin) ||
			Object.hasOwn(runtime, name) ||
			lockedPins[name] !== pin ||
			!isRecord(entry) ||
			entry.dev !== true ||
			entry.version !== pin
		)
			findings.push(
				`${name}: use an exact development-only pin matching the package lock`,
			);
	}
	const transitive = packages[TYPE_COMPILER.packagePrefix + undici];
	if (
		Object.hasOwn(pins, undici) ||
		Object.hasOwn(runtime, undici) ||
		!isRecord(transitive) ||
		transitive.dev !== true ||
		typeof transitive.version !== "string" ||
		!EXACT_PACKAGE_VERSION.test(transitive.version)
	)
		findings.push(
			undici +
				": keep the exact version in the lock as a transitive development package",
		);
	return findings;
};

/** @param {string[]} args @param {TypeCheckInputs} inputs */
const checkTypes = (
	args,
	{
		realPath = realpathSync,
		readConfig = readConfiguration,
		scopeInputs,
		inputFiles,
		compile = runCompiler,
		openScratch = openCompilerScratch,
		closeScratch = closeCompilerScratch,
		writeLine = writeOutputLine,
		writeProblem = writeProblemLine,
		writeStreams = writeCompilerStream,
	},
) => {
	const root = readTypeRoot(args, realPath);
	const packageFindings =
		root === realPath(PROJECT_ROOT)
			? checkTypePackageContract(
					readRootRecord(root, TYPE_COMPILER.manifest),
					readRootRecord(root, TYPE_COMPILER.lock),
				)
			: [];
	for (const finding of packageFindings) writeProblem(`types: ${finding}`);
	const configurationFile = join(
		CHECK_POLICIES.folder,
		CHECK_POLICIES.typeRoots,
	);
	const scope = readScope(
		root,
		{
			configuration: readConfig(root, configurationFile),
			configurationFile,
			directories: CHECK_POLICIES.typeDirectories,
			layout: REPOSITORY_LAYOUT,
			reader: CHECK_READER,
			packagePrefix: TYPE_COMPILER.packagePrefix,
		},
		scopeInputs,
	);

	for (const finding of scope.findings) writeProblem(`types: ${finding}`);
	for (const name of scope.unassessed)
		writeProblem(`types: unassessed: ${name}`);
	if (!scope.roots.length) return 2;

	let implicitAnyCount = 0;
	/** @type {CompileStage} */
	const runCompilerStage = (compilerArgs, stage, scopeReceipt) => {
		if (scopeReceipt) writeLine(JSON.stringify(scopeReceipt));

		const result = compile(root, compilerArgs, TYPE_COMPILER);
		const { status, signal } = result;

		writeLine(JSON.stringify({ compiler: stage, exit: status, signal }));
		let isImplicitAny = false;
		const stdout = result.stdout
			?.split("\n")
			.filter((line) => {
				const match = DIAGNOSTIC.exec(line)?.groups;
				if (match) {
					isImplicitAny = IMPLICIT_ANY_CODES.has(match.code);
					if (isImplicitAny) implicitAnyCount++;
					return !isImplicitAny;
				}
				if (isImplicitAny && INDENTED_DIAGNOSTIC_CONTINUATION.test(line))
					return false;
				isImplicitAny = false;
				return true;
			})
			.join("\n");
		writeStreams({ stdout, stderr: result.stderr });

		return requireCompilerResult(result, stage);
	};
	const installation = readCompilerForRoots(
		root,
		scope.roots.map(({ name }) => name),
		{ ...inputFiles, compile: runCompilerStage },
	);
	const scratch = openScratch(root);
	let findings = scope.findings.length + packageFindings.length;

	try {
		const config = join(scratch, COMMAND_PATHS.tsconfigFile);
		for (const compilerRoot of scope.roots) {
			try {
				const result = checkRoot({
					root,
					compilerRoot,
					scope,
					installation,
					config,
					settings: TYPE_COMPILER,
					compile: runCompilerStage,
					files: inputFiles,
				});
				for (const message of result.messages.filter((entry) => {
					if (!("line" in entry)) return true;
					const { kind, code, disposition } = JSON.parse(entry.line);
					return (
						disposition === "active" ||
						kind !== "type" ||
						!IMPLICIT_ANY_CODES.has(code.slice(2))
					);
				})) {
					if ("line" in message) writeLine(message.line);
					else writeProblem(message.problem);
				}
				findings += result.findings;
			} catch (error) {
				writeProblem(
					compilerRoot.name +
						": " +
						(error instanceof Error ? error.message : error) +
						". Compiler input and diagnostic assessments incomplete for this root.",
				);
				findings++;
			}
		}
	} finally {
		closeScratch(scratch);
	}
	writeLine(`types: ${implicitAnyCount} implicit any diagnostics`);
	writeLine(
		"types: " +
			scope.rootCount +
			" roots, " +
			scope.count +
			" files, " +
			findings +
			" findings",
	);

	return findings === 0 ? 0 : 1;
};

/** @param {string[]} args @param {TypeCheckInputs} [inputs] */
export const runTypes = (args, inputs = {}) => {
	try {
		return checkTypes(args, inputs);
	} catch (error) {
		const writeProblem = inputs.writeProblem ?? writeProblemLine;
		writeProblem(`types: ${error instanceof Error ? error.message : error}`);
		return 2;
	}
};

const runTypesCommand = (args) => {
	const root = readTypeRoot(args, realpathSync);
	const folder = buildReportRun(root, REPORT_FOLDERS.checks, {
		label: "types",
		startedAt: new Date(),
		pid: process.pid,
	});
	const path = join(folder, "types.log");
	const lines = [];
	let summary;
	const code = runTypes(args, {
		writeLine: (line) => {
			lines.push(`${line}\n`);
			if (line.startsWith("types: ") && line.includes(" roots, "))
				summary = line;
		},
		writeProblem: (line) => lines.push(`${line}\n`),
		writeStreams: ({ stdout, stderr }) =>
			lines.push(stdout ?? "", stderr ?? ""),
	});
	writeReport(path, lines.join(""), {
		site: root,
		folder: REPORT_FOLDERS.checks,
	});
	writeOutputLine(`types details: ${path}`);
	if (summary) writeOutputLine(summary);
	return code;
};

if (import.meta.main) {
	try {
		process.exitCode = runTypesCommand(process.argv.slice(2));
	} catch (error) {
		writeProblemLine(
			`types: ${error instanceof Error ? error.message : error}`,
		);
		process.exitCode = 2;
	}
}
