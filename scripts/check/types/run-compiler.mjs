// Run the root's pinned compiler with one strict configuration and preserve its raw output.
import { spawnSync } from "node:child_process";
import { realpathSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import { readRecord, readRootRecord } from "./read-root-inputs.mjs";
import { isRecord } from "../../../src/shared/is-record.mjs";
import { readScope } from "./read-scope.mjs";
import { EXACT_PACKAGE_VERSION } from "./type-compiler.mjs";

/** @typedef {ReturnType<typeof readScope>["roots"][number]} CompilerRoot */

/** @param {string} root @param {string[]} args */
export const runCompiler = (root, args, settings) => {
	const compiler = join(root, settings.compilerEntry);

	return spawnSync(process.execPath, [compiler, ...args], {
		cwd: root,
		encoding: "utf8",
		maxBuffer: settings.maxOutput,
	});
};

export const requireCompilerResult = (result, stage) => {
	const { stdout, stderr, status, signal, error } = result;

	if (error || stderr || (status !== 0 && status !== 1 && status !== 2))
		throw new Error(
			stage +
				" compiler failed: " +
				(error?.message ??
					(signal || `exit ${status}${stderr ? " with stderr" : ""}`)),
			{ cause: error },
		);

	return { stdout, status };
};

/** @param {string} root */
export const readInstallation = (
	root,
	settings,
	{ compile, realPath = realpathSync, readText },
) => {
	const manifest = readRootRecord(root, settings.manifest, {
		realPath,
		readText,
	});
	const lock = readRootRecord(root, settings.lock, { realPath, readText });
	const packageLock = lock.packages;
	const pins = manifest.devDependencies;
	const native = `@typescript/typescript-${process.platform}-${process.arch}`;
	const compilerFolder = realPath(
		join(root, settings.packageFolder, settings.packages.compiler),
	);
	const libraryFolder = join(dirname(compilerFolder), native);
	const nodeFolder = join(root, settings.packageFolder, settings.packages.node);
	const undiciFolder = join(
		root,
		settings.packageFolder,
		settings.packages.undici,
	);

	if (!(isRecord(pins) && isRecord(packageLock) && isRecord(packageLock[""])))
		throw new Error("Missing development pins or package lock records");

	const lockedPins = packageLock[""].devDependencies;
	const compiler = readRecord(
		join(compilerFolder, settings.manifest),
		readText,
	);
	const installationFiles = [
		{ name: "typescript", directory: compilerFolder, isDirect: true },
		{ name: "@types/node", directory: nodeFolder, isDirect: true },
		{ name: "undici-types", directory: undiciFolder, isDirect: false },
	];

	for (const { name, directory: folder, isDirect } of installationFiles) {
		const installed = readRecord(join(folder, settings.manifest), readText);
		const entry = packageLock[settings.packagePrefix + name];
		const pin = isDirect ? pins[name] : isRecord(entry) && entry.version;
		if (
			typeof pin !== "string" ||
			!EXACT_PACKAGE_VERSION.test(pin) ||
			!isRecord(entry) ||
			entry.version !== pin ||
			installed.version !== pin ||
			(isDirect && (!isRecord(lockedPins) || lockedPins[name] !== pin))
		)
			throw new Error(
				name +
					" has a missing or inconsistent version pin (" +
					pin +
					"); installed " +
					installed.version,
			);
	}
	if (isRecord(compiler.optionalDependencies)) {
		const platform = readRecord(
			join(libraryFolder, settings.manifest),
			readText,
		);
		if (
			platform.version !== compiler.version ||
			compiler.optionalDependencies[native] !== compiler.version
		)
			throw new Error(
				`${native} does not match the TypeScript compiler version`,
			);
	}

	const version = compile(["--version"], "version");

	if (
		version.status !== 0 ||
		version.stdout.trim() !== `Version ${compiler.version}`
	)
		throw new Error("TypeScript executable does not report its pinned version");

	return {
		library: resolve(libraryFolder, settings.libraryFolder),
		node: realPath(nodeFolder),
		undici: realPath(undiciFolder),
		modules: join(root, settings.packageFolder),
	};
};

/** @param {string} root @param {CompilerRoot} compilerRoot @param {{config: string, settings: {module: string, target: string, libraries: Record<"node" | "dom", string[]>, typeFolder: string}, write?: typeof writeFileSync}} inputs */
export const writeCompilerConfig = (
	root,
	compilerRoot,
	{ config, settings, write = writeFileSync },
) => {
	const { environment, files, additionalLibraries, additionalTypes } =
		compilerRoot;
	const isNode = environment === "node";

	write(
		config,
		JSON.stringify({
			compilerOptions: {
				allowJs: true,
				checkJs: true,
				noEmit: true,
				strict: true,
				module: settings.module,
				target: settings.target,
				lib: [...settings.libraries[environment], ...additionalLibraries],
				types: [...(isNode ? ["node"] : []), ...additionalTypes],
				typeRoots: [join(root, settings.typeFolder)],
				noUncheckedSideEffectImports: true,
			},
			files: files.map((path) => join(root, path)),
		}),
	);
};
