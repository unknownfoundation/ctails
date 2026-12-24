// Verify the compiler's listed inputs and attribute each diagnostic to its actual owner.
import { realpathSync, statSync } from "node:fs";
import { isAbsolute, join, resolve } from "node:path";
import { readInstallation, writeCompilerConfig } from "./run-compiler.mjs";
import { resolveRelativePath } from "./read-root-inputs.mjs";
import { readScope } from "./read-scope.mjs";
import { checkGrammar } from "./check-grammar.mjs";

/** @typedef {ReturnType<typeof readScope>} Scope */
/** @typedef {Scope["roots"][number]} CompilerRoot */
/** @typedef {ReturnType<typeof readInstallation>} Installation */
/** @typedef {{file: string, line: number, column: number, code: string}} Diagnostic */

const LINE_BREAK = /\r?\n/;

export const INDENTED_DIAGNOSTIC_CONTINUATION = /^ {2,}\S/;

const QUOTE = /['"]/;

const DECLARATION = /\.d\.[cm]?ts$/;

export const DIAGNOSTIC =
	/^(?<file>.+?)\((?<row>\d+),(?<column>\d+)\): error TS(?<code>\d+): \s*\S/;

const GLOBAL_DIAGNOSTIC = /^error TS\d+: /;

// Diagnostics whose cause is implicit any; their count is reported without annotation requests.
export const IMPLICIT_ANY_CODES = new Set([
	"7005",
	"7006",
	"7015",
	"7017",
	"7019",
	"7022",
	"7023",
	"7024",
	"7031",
	"7034",
	"7053",
	"7057",
]);

// These diagnostics identify module resolution or import binding failures, including side-effect imports.
const IMPORT_ERRORS = new Set([
	"1192",
	"2305",
	"2306",
	"2307",
	"2459",
	"2614",
	"2724",
	"2792",
	"2834",
	"2835",
	"2882",
]);

/** @param {string} path */
const isPhysicalFile = (path) =>
	statSync(path, { throwIfNoEntry: false })?.isFile() === true;

/** @param {string} root @param {string} stdout */
const parseEvidence = (root, stdout, isFile) => {
	/** @type {Diagnostic[]} */
	const diagnostics = [];
	/** @type {Set<string>} */
	const files = new Set();

	for (const line of stdout.trimEnd().split(LINE_BREAK)) {
		const match = DIAGNOSTIC.exec(line)?.groups;
		if (files.size === 0 && match) {
			diagnostics.push({
				file: resolve(root, match.file),
				line: Number(match.row),
				column: Number(match.column),
				code: match.code,
			});
		} else if (isAbsolute(line) && !files.has(line) && isFile(line)) {
			files.add(line);
		} else if (GLOBAL_DIAGNOSTIC.test(line)) {
			throw new Error(`Compiler diagnostic has no file owner: ${line}`);
		} else if (
			!(
				files.size === 0 &&
				diagnostics.length &&
				INDENTED_DIAGNOSTIC_CONTINUATION.test(line)
			)
		) {
			throw new Error(
				"Compiler evidence has an unrecognized line: " +
					(line || "(empty output)"),
			);
		}
	}
	if (!files.size) throw new Error("Compiler evidence has no file list");

	return { diagnostics, files };
};

/** @param {string} code @param {string | undefined} character */
const isImportError = (code, character) => {
	if (IMPORT_ERRORS.has(code)) return true;

	// A DOM-only compiler cannot distinguish a missing Node module from a missing Node global by diagnostic code alone.
	return code === "2591" && QUOTE.test(character ?? "");
};

/** @param {string} text */
const readLineOffsets = (text) => {
	const offsets = [0];

	for (const match of text.matchAll(/\r\n|[\n\r\u2028\u2029]/g))
		offsets.push(match.index + match[0].length);

	return offsets;
};

/** @param {Diagnostic} diagnostic @param {number[]} offsets @param {number} length */
const resolveDiagnosticOffset = ({ line, column }, offsets, length) => {
	const start = offsets[line - 1];
	// Compiler coordinates count UTF-16 code units and may point to the position at EOF.
	const next = offsets[line] ?? length + 1;

	if (start === undefined || column < 1 || column > next - start) return;

	return start + column - 1;
};

/** @param {boolean} hasInvalidSyntax @param {string} code @param {string | undefined} character */
const resolveDiagnosticKind = (hasInvalidSyntax, code, character) => {
	if (hasInvalidSyntax) return "structure";

	return isImportError(code, character) ? "import" : "type";
};

/** @param {string} root @param {CompilerRoot} compilerRoot
 * @param {{owners: Map<string, CompilerRoot>, installation: Installation, listed: Set<string>, settings: {declarations: Record<string, string>}, realPath: (path: string) => string}} input */
const checkInputEvidence = (
	root,
	compilerRoot,
	{ owners, installation, listed, settings, realPath },
) => {
	const isNode = compilerRoot.environment === "node";
	const nodeDeclarations = [installation.node, installation.undici];
	const declarationDirectories = [
		installation.modules,
		installation.library,
		...nodeDeclarations,
	];
	const findings = [...compilerRoot.files, ...compilerRoot.imported]
		.filter((path) => !listed.has(join(root, path)))
		.map(
			(path) =>
				"Compiler did not list required input: " +
				path +
				". Syntax and diagnostics unassessed for this input.",
		);
	const requiredDeclarations = new Set([
		join(installation.library, settings.declarations.target),
		...compilerRoot.additionalLibraries.map((library) =>
			join(installation.library, `lib.${library.toLowerCase()}.d.ts`),
		),
		...(isNode
			? [
					join(installation.node, settings.declarations.index),
					join(installation.undici, settings.declarations.index),
				]
			: [
					join(installation.library, settings.declarations.dom),
					join(installation.library, settings.declarations.domIterable),
				]),
	]);
	const sources = [];

	for (const file of listed) {
		const path = resolveRelativePath(root, file);
		if (path && owners.has(path)) {
			sources.push(path);
			continue;
		}
		const physical = realPath(file);
		requiredDeclarations.delete(physical);
		if (
			!DECLARATION.test(physical) ||
			(!isNode &&
				nodeDeclarations.some((folder) =>
					resolveRelativePath(folder, physical),
				)) ||
			!declarationDirectories.some((folder) =>
				resolveRelativePath(folder, physical),
			)
		)
			findings.push(
				"Compiler read an outside or unowned input: " +
					(path ?? file) +
					". Syntax and diagnostics unassessed for this input.",
			);
	}
	if (requiredDeclarations.size)
		findings.push(
			"Compiler evidence is missing declarations: " +
				[...requiredDeclarations].join(", ") +
				". Completeness of this root's type assessment is unconfirmed.",
		);

	return { sources, findings };
};

/** @param {CompilerRoot[]} roots @param {string} name @param {{modules: string, listed: Set<string>}} packages */
const checkIsolatedPackages = (roots, name, { modules, listed }) => {
	const findings = [];

	for (const owner of roots) {
		if (owner.name === name) continue;
		for (const packageName of owner.isolatedPackages) {
			const folder = join(modules, packageName);

			if ([...listed].some((file) => resolveRelativePath(folder, file)))
				findings.push(
					"Compiler read package " +
						packageName +
						" outside its " +
						owner.name +
						" root",
				);
		}
	}

	return findings;
};

const checkDiagnostics = ({ root, compilerRoot, scope, evidence, syntax }) => {
	const owners = scope.owners[compilerRoot.environment];
	/** @type {Map<string, number[]>} */
	const lines = new Map();
	let findings = syntax.invalid.size;
	const messages = [];

	for (const diagnostic of evidence.diagnostics) {
		const path = resolveRelativePath(root, diagnostic.file);
		const owner = path && owners.get(path);
		if (!(path && owner && evidence.files.has(diagnostic.file))) {
			messages.push({
				problem: `Compiler diagnostic has no file owner: ${diagnostic.file}`,
			});
			findings++;
			continue;
		}
		const text = syntax.texts.get(path);
		if (text === undefined) continue;
		const offsets = lines.get(path) ?? readLineOffsets(text);
		lines.set(path, offsets);
		const offset = resolveDiagnosticOffset(diagnostic, offsets, text.length);
		if (offset === undefined) {
			messages.push({
				problem:
					compilerRoot.name +
					": invalid compiler diagnostic location in " +
					path +
					"(" +
					diagnostic.line +
					"," +
					diagnostic.column +
					"), TS" +
					diagnostic.code,
			});
			findings++;
			continue;
		}
		const isActive = scope.active.has(path);
		const kind = resolveDiagnosticKind(
			syntax.invalid.has(path),
			diagnostic.code,
			text[offset],
		);
		if (kind === "import" || (kind === "type" && isActive)) findings++;
		messages.push({
			line: JSON.stringify({
				root: compilerRoot.name,
				owner: owner.name,
				file: path,
				line: diagnostic.line,
				column: diagnostic.column,
				code: `TS${diagnostic.code}`,
				input: owner.imported.includes(path) ? "imported" : "source",
				disposition: isActive ? "active" : "future",
				kind,
			}),
		});
	}

	return { findings, messages };
};

export const checkRoot = ({
	root,
	compilerRoot,
	scope,
	installation,
	config,
	settings,
	compile,
	files = {},
}) => {
	const { name, environment, imported } = compilerRoot;
	const {
		isFile = isPhysicalFile,
		realPath = realpathSync,
		readText,
		write,
	} = files;

	writeCompilerConfig(root, compilerRoot, { config, settings, write });

	const args = ["--project", config, "--pretty", "false"];
	const result = compile([...args, "--listFiles"], name, {
		root: name,
		environment,
		imported,
	});
	const evidence = parseEvidence(root, result.stdout, isFile);

	if ((result.status === 0) !== (evidence.diagnostics.length === 0))
		throw new Error("Compiler exit and diagnostic evidence disagree");

	const inputs = checkInputEvidence(root, compilerRoot, {
		owners: scope.owners[environment],
		installation,
		listed: evidence.files,
		settings,
		realPath,
	});
	const inputFindings = [
		...inputs.findings,
		...checkIsolatedPackages(scope.roots, name, {
			modules: installation.modules,
			listed: evidence.files,
		}),
	];
	const syntax = checkGrammar(root, name, {
		sources: inputs.sources,
		readText,
	});
	const { findings, messages } = checkDiagnostics({
		root,
		compilerRoot,
		scope,
		evidence,
		syntax,
	});

	return {
		findings: inputFindings.length + findings,
		messages: [
			...inputFindings.map((problem) => ({ problem: `${name}: ${problem}` })),
			...syntax.problems.map((problem) => ({ problem })),
			...messages,
		],
	};
};
