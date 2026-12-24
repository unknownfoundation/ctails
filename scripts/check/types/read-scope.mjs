// Declared ownership ties each compiler finding to one source scope.
import {
	lstatSync,
	readFileSync,
	readlinkSync,
	realpathSync,
	statSync,
} from "node:fs";
import { dirname, isAbsolute, join, relative, resolve, sep } from "node:path";
import { buildCheckFileReader } from "../../shared/repository/build-check-file-reader.mjs";
import { JAVASCRIPT, resolveRelativePath } from "./read-root-inputs.mjs";
import { isRecord } from "../../../src/shared/is-record.mjs";
import { findSourceRecordModule } from "../../shared/records/find-source-record.mjs";

/** @typedef {"node" | "dom"} Environment */
/** @typedef {{name: string, environment: Environment, files: string[], imported: string[], additionalLibraries: string[], additionalTypes: string[], isolatedPackages: string[]}} CompilerRoot */
/** @typedef {{active: Set<string>, roots: CompilerRoot[], owners: Record<Environment, Map<string, CompilerRoot>>, count: number, rootCount: number, findings: string[], unassessed: Set<string>}} Scope */
const sourceFiles = {
	/** @param {string} path */
	status: (path) => lstatSync(path, { throwIfNoEntry: false }),
	realPath: realpathSync,
	readLink: readlinkSync,
	/** @param {string} path */
	isFile: (path) => statSync(path).isFile(),
	/** @param {string} path */
	readText: (path) => readFileSync(path, "utf8"),
};

const COMPILER_ROOT_NAME = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

const TYPE_INPUT_EXTENSION = /\.(?:[cm]?js|json)$/;

/** @param {unknown} value @param {string} name @param {string[]} findings */
const readPaths = (value, name, findings) => {
	if (!(Array.isArray(value) && value.length)) {
		findings.push(`${name} must contain a nonempty list of paths`);

		return [];
	}

	/** @type {Set<string>} */
	const paths = new Set();

	for (const path of value) {
		if (
			typeof path !== "string" ||
			path.includes("\\") ||
			path.split("/").some((part) => !part || part === "." || part === "..") ||
			isAbsolute(path) ||
			paths.has(path)
		) {
			findings.push(`${name} has an invalid or repeated path: ${path}`);
		} else paths.add(path);
	}

	return [...paths];
};

/** @param {string} root @param {string} file */
const resolveSourceAlias = (root, file, readLink) => {
	const target = resolveRelativePath(
		root,
		resolve(dirname(file), readLink(file)),
	);

	if (!(JAVASCRIPT.test(file) && target))
		throw new Error(
			`Symbolic link is not an internal JavaScript source alias: ${file}`,
		);

	return target;
};

/** @param {string} root @param {string} name @param {{checkFiles: ReturnType<typeof buildCheckFileReader>, declaredSources: Set<string>, findings: string[], files: typeof sourceFiles}} inputs */
const readSourceFolder = (
	root,
	name,
	{ checkFiles, declaredSources, findings, files },
) => {
	const folder = join(root, name);

	try {
		const status = files.status(folder);
		if (!status) return [];
		if (!status.isDirectory())
			throw new Error(
				"Source directory must be a directory without a symbolic link",
			);
		// Explicit compiler ownership takes precedence over discovery ignores.
		const named = [...declaredSources].flatMap((source) => {
			if (!source.startsWith(`${name}/`) || checkFiles.includes(source, false))
				return [];

			const path = join(root, source);
			const entry = files.status(path);
			const parent = dirname(path);

			return entry && files.realPath(parent) === parent
				? [{ entry, path }]
				: [];
		});

		return [...checkFiles.listFiles(folder), ...named];
	} catch (error) {
		findings.push(
			folder +
				": " +
				error +
				". Source discovery and ownership unassessed here.",
		);

		return [];
	}
};

const isToolTestInput = (source, layout) =>
	source.startsWith(`${layout.toolFolder}/`) &&
	(source.endsWith(".test.mjs") ||
		source.includes("/fixtures/") ||
		source.startsWith("scripts/shared/testing/"));

/** @param {string} root @param {Set<string>} files @param {{aliases: Map<string, string>, findings: string[], realPath: typeof realpathSync}} inputs */
const checkSourceAliases = (root, files, { aliases, findings, realPath }) => {
	for (const [source, target] of aliases) {
		try {
			if (
				files.has(target) &&
				realPath(join(root, source)) === join(root, target)
			)
				continue;
			findings.push(
				"Symbolic link " +
					source +
					" must target a discovered JavaScript file: " +
					target,
			);
		} catch (error) {
			findings.push(`Cannot read symbolic link ${source}: ${error}`);
		}
		aliases.delete(source);
	}

	return { files: new Set([...files, ...aliases.keys()]), aliases };
};

/** @param {string} root @param {{directories: string[], findings: string[], declaredSources: Set<string>, configurationFile: string, layout: {toolFolder: string, siteTestPrefix: string}, checkFiles: ReturnType<typeof buildCheckFileReader>, fileSystem: typeof sourceFiles}} inputs */
const readSources = (
	root,
	{
		directories,
		findings,
		declaredSources,
		configurationFile,
		layout,
		checkFiles,
		fileSystem,
	},
) => {
	/** @type {Set<string>} */
	const files = new Set();
	/** @type {Map<string, string>} */
	const aliases = new Map();
	for (const name of directories) {
		for (const { entry, path } of readSourceFolder(root, name, {
			checkFiles,
			declaredSources,
			findings,
			files: fileSystem,
		})) {
			const source = relative(root, path).split(sep).join("/");
			// Tooling tests share the script shelf. Only declared runner and browser sources belong to the compiler on the test shelf.
			if (
				!declaredSources.has(source) &&
				(source === configurationFile ||
					isToolTestInput(source, layout) ||
					name.startsWith(layout.siteTestPrefix))
			)
				continue;
			if (entry.isSymbolicLink()) {
				try {
					aliases.set(
						source,
						resolveSourceAlias(root, path, fileSystem.readLink),
					);
				} catch (error) {
					findings.push(String(error));
				}
			}
			if (entry.isFile() && JAVASCRIPT.test(source)) files.add(source);
		}
	}

	return checkSourceAliases(root, files, {
		aliases,
		findings,
		realPath: fileSystem.realPath,
	});
};

/** @param {Record<string, unknown>} entry @param {string} key @param {{label: string, findings: string[]}} inputs */
const readOptionalPaths = (entry, key, { label, findings }) => {
	return Object.hasOwn(entry, key)
		? readPaths(entry[key], `${label} ${key}`, findings)
		: [];
};

/** @param {unknown} entry @param {string} label @param {{configurationFile: string, findings: string[]}} inputs @returns {CompilerRoot | undefined} */
const parseCompilerRoot = (entry, label, { configurationFile, findings }) => {
	if (!isRecord(entry)) {
		findings.push(`${label} in ${configurationFile} must be an object`);

		return;
	}

	const { name, environment } = entry;
	const fields = Object.keys(entry).filter(
		(key) =>
			![
				"name",
				"environment",
				"files",
				"imported",
				"additionalLibraries",
				"additionalTypes",
				"isolatedPackages",
			].includes(key),
	);
	const files = readPaths(entry.files, label, findings);
	const imported = readOptionalPaths(entry, "imported", { label, findings });
	const additionalLibraries = readOptionalPaths(entry, "additionalLibraries", {
		label,
		findings,
	});
	const additionalTypes = readOptionalPaths(entry, "additionalTypes", {
		label,
		findings,
	});
	const isolatedPackages = readOptionalPaths(entry, "isolatedPackages", {
		label,
		findings,
	});

	if (fields.length)
		findings.push(
			label +
				" has unknown keys in " +
				configurationFile +
				": " +
				fields.join(", "),
		);
	if (typeof name !== "string" || !COMPILER_ROOT_NAME.test(name)) {
		findings.push(`${label} has an invalid compiler root name: ${name}`);

		return;
	}
	if (environment !== "node" && environment !== "dom") {
		findings.push(
			`${name} has an unknown compiler environment: ${environment}`,
		);

		return;
	}

	return {
		name,
		environment,
		files,
		imported,
		additionalLibraries,
		additionalTypes,
		isolatedPackages,
	};
};

/** @param {unknown} value @param {string} configurationFile @param {{findings: string[], unassessed: Set<string>}} inputs */
const readRoots = (value, configurationFile, { findings, unassessed }) => {
	/** @type {CompilerRoot[]} */
	const roots = [];

	if (!(Array.isArray(value) && value.length)) {
		findings.push("Type scope must contain a nonempty list of roots");
		unassessed.add("all compiler roots");

		return roots;
	}

	const names = new Set();

	for (const [index, entry] of value.entries()) {
		const label = `root ${index + 1}`;
		const before = findings.length;
		const compilerRoot = parseCompilerRoot(entry, label, {
			configurationFile,
			findings,
		});
		const name = compilerRoot?.name ?? label;
		if (names.has(name))
			findings.push(
				`Repeated compiler root name in ${configurationFile}: ${name}`,
			);
		if (findings.length !== before) unassessed.add(name);
		names.add(name);
		if (compilerRoot) roots.push(compilerRoot);
	}

	return roots;
};

/** @param {string} root @param {CompilerRoot} compilerRoot @param {{sources: ReturnType<typeof readSources>, findings: string[], packages: string, files: typeof sourceFiles}} inputs */
const checkRootFiles = (
	root,
	compilerRoot,
	{ sources, findings, packages, files: fileSystem },
) => {
	const { name, files, imported } = compilerRoot;

	for (const path of files) {
		if (!sources.files.has(path))
			findings.push(`${name} lists a missing or invalid source: ${path}`);
		const target = sources.aliases.get(path);
		if (target && !files.includes(target))
			findings.push(
				`${name} must own symbolic link target ${target} for ${path}`,
			);
	}
	for (const path of imported) {
		const file = join(root, path);
		try {
			if (
				sources.files.has(path) ||
				path.startsWith(packages) ||
				!TYPE_INPUT_EXTENSION.test(path) ||
				fileSystem.realPath(file) !== file ||
				!fileSystem.isFile(file)
			)
				findings.push(`${name} lists an invalid imported input: ${path}`);
		} catch (error) {
			findings.push(`${name} cannot read imported input ${path}: ${error}`);
		}
	}
};

const writeSourceRecordInputs = (
	root,
	compilerRoots,
	{ files, sourcePrefix, readText },
) => {
	const recordRoot = compilerRoots.find(({ name }) => name === "scripts-node");

	if (!recordRoot) return;

	const declared = new Set(compilerRoots.flatMap((entry) => entry.files));

	for (const source of files) {
		if (
			source.startsWith(sourcePrefix) &&
			source.endsWith(".mjs") &&
			!declared.has(source) &&
			findSourceRecordModule(readText(join(root, source)))
		)
			recordRoot.files.push(source);
	}
};

/** @param {CompilerRoot} root @param {Scope["owners"]} owners @param {{findings: string[], unassessed: Set<string>}} inputs */
const checkOwners = (root, owners, { findings, unassessed }) => {
	const { name, environment, files, imported } = root;
	const paths = owners[environment];

	for (const path of [...files, ...imported]) {
		const owner = paths.get(path);
		if (owner) {
			findings.push(
				path +
					" has two " +
					environment +
					" owners: " +
					owner.name +
					", " +
					name,
			);
			unassessed.add(owner.name);
		} else paths.set(path, root);
	}
};

/** @param {string} root @returns {Scope} */
export const readScope = (
	root,
	{
		configuration,
		configurationFile,
		directories,
		layout,
		packagePrefix,
		reader,
	},
	{
		fileSystem = sourceFiles,
		checkFiles = buildCheckFileReader(root, reader),
	} = {},
) => {
	/** @type {string[]} */
	const findings = [];
	/** @type {Set<string>} */
	const unassessedRoots = new Set();
	const fields = Object.keys(configuration).filter(
		(key) => key !== "active" && key !== "roots",
	);

	if (fields.length)
		findings.push(`Unknown keys in ${configurationFile}: ${fields.join(", ")}`);

	const beforeActive = findings.length;
	const activeRoots = new Set(
		readPaths(configuration.active, "Active scope", findings),
	);

	if (findings.length !== beforeActive)
		unassessedRoots.add("active scope enforcement for invalid entries");

	const roots = readRoots(configuration.roots, configurationFile, {
		findings,
		unassessed: unassessedRoots,
	});
	const sources = readSources(root, {
		directories,
		findings,
		declaredSources: new Set(roots.flatMap(({ files }) => files)),
		configurationFile,
		layout,
		checkFiles,
		fileSystem,
	});
	writeSourceRecordInputs(root, roots, {
		files: sources.files,
		sourcePrefix: layout.sourcePrefix,
		readText: fileSystem.readText,
	});

	/** @type {Scope["owners"]} */
	const owners = { node: new Map(), dom: new Map() };

	for (const compilerRoot of roots) {
		const before = findings.length;
		checkRootFiles(root, compilerRoot, {
			sources,
			findings,
			packages: packagePrefix,
			files: fileSystem,
		});
		checkOwners(compilerRoot, owners, {
			findings,
			unassessed: unassessedRoots,
		});
		if (findings.length !== before) unassessedRoots.add(compilerRoot.name);
	}
	for (const source of sources.files) {
		if (!(owners.node.has(source) || owners.dom.has(source)))
			findings.push(
				"Unowned source: " +
					source +
					". Syntax and diagnostics unassessed for this input.",
			);
	}
	for (const path of activeRoots) {
		if (!sources.files.has(path))
			findings.push(
				"Active path is outside the discovered scope: " +
					path +
					". Active enforcement unassessed for this input.",
			);
	}

	const availableRoots = roots.filter(({ name }) => !unassessedRoots.has(name));

	// A root whose own input fails validation cannot supply ownership to another root.
	for (const environment of Object.values(owners)) {
		for (const [path, owner] of environment) {
			if (unassessedRoots.has(owner.name)) environment.delete(path);
		}
	}

	return {
		active: activeRoots,
		roots: availableRoots,
		owners,
		count: sources.files.size,
		rootCount: Array.isArray(configuration.roots)
			? configuration.roots.length
			: 0,
		findings,
		unassessed: unassessedRoots,
	};
};
