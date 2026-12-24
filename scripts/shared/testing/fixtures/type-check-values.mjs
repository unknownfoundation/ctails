import { dirname, join, relative, resolve } from "node:path";
import { CHECK_POLICIES } from "../../../check/check-policies/read-check-policy.mjs";
import { readScope } from "../../../check/types/read-scope.mjs";
import { TYPE_COMPILER } from "../../../check/types/type-compiler.mjs";
import { readConfiguration, runTypes } from "../../../check/types/types.mjs";
import { CHECK_READER } from "../../config/check-reader.mjs";
import { REPOSITORY_LAYOUT } from "../../config/repository-layout.mjs";
import { buildCheckValues } from "./check-values.mjs";

export const TYPE_PILOT = "scripts/check/mentions/check-comments.mjs";
export const TYPE_FUTURE = "scripts/round.mjs";
const TYPE_CONFIGURATION = "scripts/check/types/type-roots.mjs";
export const VALID_CALL =
	"/** @param {number} count */\nconst double = (count) => count * 2;\nexport const total = double(2);\n";
export const WRONG_CALL = VALID_CALL.replace("double(2)", "double(String(2))");
export const NODE_ROOT = {
	name: "scripts-node",
	environment: "node",
	files: [TYPE_PILOT, TYPE_FUTURE],
};
const TYPE_CONFIGURATION_VALUE = {
	active: [TYPE_PILOT],
	roots: [NODE_ROOT],
};

const DEVELOPMENT_PINS = { typescript: "7.0.2", "@types/node": "24.19.5" };
const LOCKED_VERSIONS = { ...DEVELOPMENT_PINS, "undici-types": "7.24.6" };
const NATIVE_COMPILER =
	"@typescript/typescript-" + process.platform + "-" + process.arch;
const LIBRARY = "node_modules/" + NATIVE_COMPILER + "/lib/";
const declarations = {
	node: [
		LIBRARY + "lib.es2025.d.ts",
		"node_modules/@types/node/index.d.ts",
		"node_modules/undici-types/index.d.ts",
	],
	dom: [
		LIBRARY + "lib.es2025.d.ts",
		LIBRARY + "lib.dom.d.ts",
		LIBRARY + "lib.dom.iterable.d.ts",
	],
};

const buildPackageRecords = (developmentPins, absentPackage) => ({
	"package.json": { type: "module", devDependencies: developmentPins },
	"package-lock.json": {
		lockfileVersion: 3,
		packages: {
			"": { devDependencies: developmentPins },
			...Object.fromEntries(
				Object.entries(LOCKED_VERSIONS).map(([name, version]) => [
					"node_modules/" + name,
					{ version, dev: true },
				]),
			),
		},
	},
	...Object.fromEntries(
		Object.entries(LOCKED_VERSIONS)
			.filter(([name]) => name !== absentPackage)
			.map(([name, version]) => [
				"node_modules/" + name + "/package.json",
				{ version },
			]),
	),
	...Object.fromEntries(
		Object.values(declarations)
			.flat()
			.map((file) => [file, ""]),
	),
	[LIBRARY + "lib.webworker.d.ts"]: "",
});

const buildScopeFileSystem = (values, { members, aliases }) => {
	const { root } = values;
	const memberName = (path) => relative(root, path);
	const missingPath = (path) =>
		new Error("ENOENT: missing prepared input " + memberName(path));
	const status = (path) => {
		if (!values.hasPath(path)) return;
		const linked = Object.hasOwn(aliases, memberName(path));
		return {
			isDirectory: () => values.isDirectory(path),
			isSymbolicLink: () => linked,
			isFile: () => !(linked || values.isDirectory(path)),
		};
	};
	const realPath = (path) => {
		if (memberName(path).startsWith("..")) return path;
		if (!values.hasPath(path)) throw missingPath(path);
		const target = aliases[memberName(path)];
		return target ? resolve(dirname(path), target) : path;
	};
	const readText = (path) => {
		if (!values.hasPath(path)) throw missingPath(path);
		const record = members[memberName(realPath(path))];
		return typeof record === "string" ? record : JSON.stringify(record);
	};
	const isFile = (path) => status(realPath(path))?.isFile() === true;
	return {
		status,
		realPath,
		readText,
		isFile,
		readLink: (path) => aliases[memberName(path)],
	};
};

export const buildTypeCheckValues = ({
	config = TYPE_CONFIGURATION_VALUE,
	files = {},
	aliases = {},
	absentPackage,
	developmentPins = DEVELOPMENT_PINS,
} = {}) => {
	const members = {
		...buildPackageRecords(developmentPins, absentPackage),
		[TYPE_CONFIGURATION]: config,
		[TYPE_PILOT]: VALID_CALL,
		[TYPE_FUTURE]: VALID_CALL,
		...files,
		...aliases,
	};
	if (config === null) delete members[TYPE_CONFIGURATION];
	for (const [file, text] of Object.entries(files))
		if (text === null) delete members[file];
	const values = buildCheckValues(members, undefined, { aliases });
	const { root } = values;
	const scratch = join(root, "compiler-scratch");
	const fileSystem = buildScopeFileSystem(values, { members, aliases });
	const { realPath, readText, isFile } = fileSystem;
	const readPolicy = (path) => ({ default: JSON.parse(readText(path)) });
	const readConfig = (checkRoot, file) =>
		readConfiguration(checkRoot, file, { realPath, readPolicy });
	const scopeInputs = { checkFiles: values.checkFiles, fileSystem };
	const checks = [];
	const inputFiles = {
		realPath,
		readText,
		isFile,
		write: (path, text) =>
			checks.push({ path, configuration: JSON.parse(text) }),
	};

	const scopeOptions = {
		configuration: config,
		configurationFile: TYPE_CONFIGURATION,
		directories: CHECK_POLICIES.typeDirectories,
		layout: REPOSITORY_LAYOUT,
		reader: CHECK_READER,
		packagePrefix: TYPE_COMPILER.packagePrefix,
	};
	const makeEvidence = (
		compilerRoot,
		{ diagnostics = [], extraFiles = [], stdout, status } = {},
	) => {
		const {
			environment,
			additionalLibraries = [],
			additionalTypes = [],
			imported = [],
		} = compilerRoot;
		const listed = [
			...new Set([
				...declarations[environment],
				...additionalLibraries.map(
					(name) => LIBRARY + "lib." + name.toLowerCase() + ".d.ts",
				),
				...additionalTypes.map(
					(name) => "node_modules/@types/" + name + "/index.d.ts",
				),
				...compilerRoot.files,
				...imported,
				...extraFiles,
			]),
		].map((path) => join(root, path));
		return {
			status: status ?? Number(diagnostics.length > 0),
			stdout: stdout ?? [...diagnostics, ...listed].join("\n") + "\n",
			stderr: "",
			signal: null,
		};
	};
	const version = {
		status: 0,
		stdout: "Version " + DEVELOPMENT_PINS.typescript + "\n",
		stderr: "",
		signal: null,
	};
	const installation = {
		library: join(root, LIBRARY.slice(0, -1)),
		node: join(root, "node_modules/@types/node"),
		undici: join(root, "node_modules/undici-types"),
		modules: join(root, "node_modules"),
	};
	const run = (receipts = {}) => {
		const output = [];
		const problems = [];
		const removed = [];
		const compilerArguments = [];
		const status = runTypes(["--root=" + root], {
			scopeInputs,
			inputFiles,
			realPath,
			readConfig,
			compile: (_root, args) => {
				compilerArguments.push(args);
				if (args[0] === "--version") return version;
				const written = checks.at(-1).configuration.files;
				const target = config.roots.find((compilerRoot) =>
					compilerRoot.files.every((file) =>
						written.includes(join(root, file)),
					),
				);
				return makeEvidence(target, receipts[target.name]);
			},
			openScratch: () => scratch,
			closeScratch: (path) => removed.push(path),
			writeLine: (line) => output.push(line + "\n"),
			writeProblem: (line) => problems.push(line + "\n"),
			writeStreams: ({ stdout, stderr }) => {
				output.push(stdout);
				problems.push(stderr);
			},
		});
		const transcript = output.join("");
		return {
			status,
			stdout: transcript,
			output: transcript + problems.join(""),
			removed,
			compilerArguments,
		};
	};

	return {
		root,
		checks,
		inputFiles,
		installation,
		version,
		readText,
		scope: () => readScope(root, scopeOptions, scopeInputs),
		rootInputs: (name, evidence) => {
			const scope = readScope(root, scopeOptions, scopeInputs);
			const compilerRoot = scope.roots.find((entry) => entry.name === name);
			return {
				root,
				compilerRoot,
				scope,
				installation,
				config: join(scratch, "tsconfig.json"),
				settings: TYPE_COMPILER,
				compile: () => makeEvidence(compilerRoot, evidence),
				files: inputFiles,
			};
		},
		run,
	};
};
