// Page builds use the same physical files in the workspace and a detached copy.
import { spawnSync } from "node:child_process";
import {
	existsSync,
	lstatSync,
	readFileSync,
	readdirSync,
	realpathSync,
	statSync,
} from "node:fs";
import {
	isAbsolute,
	join,
	matchesGlob,
	posix,
	relative,
	resolve,
} from "node:path";
import { fileURLToPath } from "node:url";

const leadingNegation = /^!/;
const leadingSlash = /^\//;
const sourceLineBreak = /\r?\n/;
export const ROOT = resolve(
	fileURLToPath(new URL("../../../", import.meta.url)),
);
export const GIT_MARKER = ".git";
export const SOURCE_IGNORE_FILE = ".gitignore";
export const RECORD_SCHEMA_SUFFIX = ".schema.json";

const MAX_GIT_LIST_BYTES = 64 * 1024 * 1024;

// Readers for one command share a file population and its read counts.
const sourcesByRoot = new Map();
const CODE_ROLES = Object.freeze([
	"build",
	"pages",
	"components",
	"consts",
	"features",
	"shared",
	"lib",
	"views",
	"styles",
	"managers",
	"adapters",
	"interaction",
	"sound",
	"engine",
	"chronology",
	"reference",
	"config",
]);

export const isRelativePath = (path) => {
	return (
		typeof path === "string" &&
		Boolean(path) &&
		path !== "." &&
		path !== ".." &&
		path === posix.normalize(path) &&
		!posix.isAbsolute(path) &&
		!path.startsWith("../") &&
		!path.endsWith("/") &&
		!path.includes("\\") &&
		!path.includes("\0")
	);
};

export const findRelativeSourcePath = (root, path) => {
	const name = isAbsolute(path) ? relative(root, path) : path;

	return isRelativePath(name) ? name : undefined;
};

export const isAuthoredSource = (path, roots) => {
	return roots.some((root) => path.startsWith(root));
};

const compareSourceNames = (left, right) => {
	if (left < right) return -1;
	return Number(left > right);
};

export const listDirectoryEntries = (folder) => {
	if (!lstatSync(folder, { throwIfNoEntry: false })?.isDirectory()) return [];

	return readdirSync(folder, { withFileTypes: true }).sort((left, right) =>
		compareSourceNames(left.name, right.name),
	);
};

export const listGameRuleNames = (entries) => {
	return entries
		.map(({ name }) => name)
		.filter(
			(name) =>
				name.endsWith(".mjs") ||
				(name.endsWith(".json") && !name.endsWith(RECORD_SCHEMA_SUFFIX)),
		);
};

const readPhysicalFileMetadata = (file) =>
	statSync(file, { throwIfNoEntry: false });
const readPhysicalEntryMetadata = (file) =>
	lstatSync(file, { throwIfNoEntry: false });
const readPhysicalFileContents = (file, encoding) =>
	readFileSync(file, encoding);
const hasPhysicalEntry = (file) => existsSync(file);

const buildSourceReader = (
	root,
	{
		readPopulation = readSourcePopulation,
		readDirectory = listDirectoryEntries,
		readContents = readPhysicalFileContents,
		hasEntry = hasPhysicalEntry,
		readFileMetadata = readPhysicalFileMetadata,
		readEntryMetadata = readPhysicalEntryMetadata,
	} = {},
) => {
	let population;
	const listSourcePopulation = () => {
		if (population === undefined) population = readPopulation(root);

		return population;
	};
	const reads = new Set();

	const resolveRelativeSourcePath = (path) => {
		const name = findRelativeSourcePath(root, path);

		if (name === undefined) throw new Error(`invalid source path: ${path}`);

		return name;
	};

	const resolvePhysicalFile = (path) => {
		return join(root, resolveRelativeSourcePath(path));
	};
	const isSourceFile = (path) => {
		return Boolean(readFileMetadata(resolvePhysicalFile(path))?.isFile());
	};
	const findSourceLocation = (path) => {
		const physical = resolvePhysicalFile(path);

		if (!readFileMetadata(physical)?.isFile())
			throw new Error(`missing source file: ${path}`);

		return physical;
	};
	const read = (path, encoding) => {
		findSourceLocation(path);

		return readFile(path, encoding);
	};
	// Preserve filesystem diagnostics for callers that distinguish them.
	const readFile = (path, encoding) => {
		const contents = readContents(resolvePhysicalFile(path), encoding);

		writeSourceRead(path);

		return contents;
	};
	const writeSourceRead = (path) => {
		const name = resolveRelativeSourcePath(path);

		reads.add(name);
	};
	const listFolderEntries = (folder) => {
		const physical = isAbsolute(folder) ? folder : join(root, folder);

		return readDirectory(physical);
	};
	const list = (folder) => {
		const name = resolveRelativeSourcePath(folder);
		const sourcePopulation = listSourcePopulation();

		return listFolderEntries(name)
			.filter((entry) => !entry.isDirectory())
			.map((entry) => posix.join(name, entry.name))
			.filter(
				(path) =>
					(!sourcePopulation || sourcePopulation.files.has(path)) &&
					isSourceFile(path),
			);
	};
	const listRoleFiles = (folder) => {
		const name = resolveRelativeSourcePath(folder);

		return [
			...list(name),
			...listFolderEntries(name)
				.filter((entry) => entry.isDirectory())
				.flatMap((entry) => listRoleFiles(posix.join(name, entry.name))),
		].sort(compareSourceNames);
	};
	const hasPath = (path) => {
		return hasEntry(resolvePhysicalFile(path));
	};
	const hasFolder = (path) => {
		return Boolean(readEntryMetadata(resolvePhysicalFile(path))?.isDirectory());
	};
	const isRegularFile = (path) => {
		return Boolean(readEntryMetadata(resolvePhysicalFile(path))?.isFile());
	};
	const resolveImportPath = (file, specifier) => {
		return posix.join(
			posix.dirname(resolveRelativeSourcePath(file)),
			specifier,
		);
	};
	return Object.freeze({
		locate: findSourceLocation,
		exists: isSourceFile,
		read,
		readFile,
		list,
		hasPath,
		resolveImportPath,
		entries: listFolderEntries,
		codeRoles: CODE_ROLES,
		listGameRuleFiles: (folder) => listGameRuleNames(listFolderEntries(folder)),
		listRoleFiles,
		recordRead: writeSourceRead,
		countReads: (roots) =>
			[...reads].filter((path) => isAuthoredSource(path, roots)).length,
		resolvePhysicalFile,
		hasDirectory: hasFolder,
		isRegularFile,
		population: listSourcePopulation,
		relativePath: resolveRelativeSourcePath,
	});
};

export const buildSourceFileReader = (sourceRoot = ROOT, readFiles) => {
	const root = resolve(sourceRoot);
	if (readFiles) return buildSourceReader(root, readFiles);
	if (!sourcesByRoot.has(root))
		sourcesByRoot.set(root, buildSourceReader(root));
	return sourcesByRoot.get(root);
};

export const readGitTree = (
	root,
	{ readRealPath = realpathSync, runGit = spawnSync } = {},
) => {
	const physicalRoot = readRealPath(root);
	const options = {
		cwd: physicalRoot,
		encoding: "utf8",
		env: {
			...process.env,
			LC_ALL: "C",
		},
		maxBuffer: MAX_GIT_LIST_BYTES,
	};
	const top = runGit("git", ["rev-parse", "--show-toplevel"], options);

	if (top.status !== 0) {
		if (top.stderr?.startsWith("fatal: not a git repository"))
			return { repository: null, isTracked: false };
		throw new Error(top.error?.message ?? top.stderr.trim());
	}

	const repository = readRealPath(top.stdout.trim());

	if (repository === physicalRoot) return { repository, isTracked: true };

	const indexed = runGit(
		"git",
		["ls-files", "-z", "--cached", "--", "."],
		options,
	);

	if (indexed.status !== 0)
		throw new Error(indexed.error?.message ?? indexed.stderr.trim());

	return { repository, isTracked: indexed.stdout.length > 0 };
};

export const requireGitTree = (root, git) => {
	const { repository, isTracked } = readGitTree(root, git);

	if (!isTracked) {
		throw new Error(
			root +
				": not a Git working tree" +
				(repository ? `; untracked by enclosing repository ${repository}` : ""),
		);
	}

	return repository;
};

// The archive has no index; only directory rules govern its fallback source walk.
const isArchiveFolderIgnored = (path, rules) => {
	let isIgnored = false;

	for (const rule of rules) {
		const pattern = rule.replace(leadingNegation, "").slice(0, -1);
		const anchored = pattern.startsWith("/") || pattern.includes("/");
		if (
			matchesGlob(
				anchored ? path : posix.basename(path),
				pattern.replace(leadingSlash, ""),
			)
		)
			isIgnored = !rule.startsWith("!");
	}

	return isIgnored;
};

export const readArchivePopulation = (
	root,
	{
		readRules = (path) =>
			existsSync(path) ? readFileSync(path, "utf8") : undefined,
		readEntries = (path) => readdirSync(path, { withFileTypes: true }),
	} = {},
) => {
	const ignoreFile = join(root, SOURCE_IGNORE_FILE);
	const text = readRules(ignoreFile);
	if (text === undefined) return null;
	const rules = text
		.split(sourceLineBreak)
		.filter((line) => !line.startsWith("#") && line.endsWith("/"));
	const files = new Set();
	const directories = new Set(["."]);
	const readBranch = (folder) => {
		for (const entry of readEntries(join(root, folder))) {
			const path = posix.join(folder, entry.name);
			if (!entry.isDirectory()) {
				files.add(path);
				continue;
			}
			if (entry.name === GIT_MARKER || isArchiveFolderIgnored(path, rules))
				continue;
			directories.add(path);
			readBranch(path);
		}
	};

	readBranch(".");

	return { files, directories };
};

export const readSourcePopulation = (
	root,
	{
		hasEntry = existsSync,
		readArchive = readArchivePopulation,
		readRealPath = realpathSync,
		runGit = spawnSync,
	} = {},
) => {
	// An independent source copy without its own Git index supplies its population through its own files.
	if (!hasEntry(join(root, GIT_MARKER))) return readArchive(root);
	requireGitTree(root, { readRealPath, runGit });

	const result = runGit(
		"git",
		[
			"-C",
			root,
			"ls-files",
			"-z",
			"--cached",
			"--others",
			"--exclude-standard",
		],
		{ encoding: "utf8", maxBuffer: MAX_GIT_LIST_BYTES },
	);

	if (result.status !== 0)
		throw new Error(result.error?.message ?? result.stderr.trim());

	const files = new Set(result.stdout.split("\0").filter(Boolean));
	const directories = new Set(["."]);

	for (const file of files) {
		for (
			let folder = posix.dirname(file);
			!directories.has(folder);
			folder = posix.dirname(folder)
		) {
			directories.add(folder);
		}
	}

	return { files, directories };
};
