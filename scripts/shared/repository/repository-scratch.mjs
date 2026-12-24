// Tool scratch stays in an ignored directory verified against the repository index.
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, realpathSync } from "node:fs";
import {
	basename,
	dirname,
	isAbsolute,
	join,
	relative,
	resolve,
	sep,
} from "node:path";
import { readGitTree } from "../../../src/shared/build/source-files.mjs";

// Resolve physical ancestors so a symlink cannot hide output inside input.
export const resolvePhysicalPath = (
	path,
	{ exists = existsSync, realPath = realpathSync } = {},
) => {
	return exists(path)
		? realPath(path)
		: join(
				resolvePhysicalPath(dirname(path), { exists, realPath }),
				basename(path),
			);
};

export const hasFolderOverlap = (
	first,
	second,
	readPhysicalPath = resolvePhysicalPath,
) => {
	const firstPath = readPhysicalPath(resolve(first)),
		secondPath = readPhysicalPath(resolve(second));

	return (
		firstPath === secondPath ||
		firstPath.startsWith(join(secondPath, sep)) ||
		secondPath.startsWith(join(firstPath, sep))
	);
};

export const hasGitTree = (root) => {
	return readGitTree(root).isTracked;
};

export const checkScratchPath = (
	path,
	settings,
	{ hasIndex, checkIgnore, listIndexed },
) => {
	if (!path || path === ".." || path.startsWith(".." + sep) || isAbsolute(path))
		return false;
	// A source copy has no index of its own; its conventional scratch folder stays local.
	if (!hasIndex())
		return path === settings.folder || path.startsWith(settings.folder + sep);

	const ignored = checkIgnore(path + sep);
	if (ignored.status !== 0) return false;

	const indexed = listIndexed(path);
	return indexed.status === 0 && indexed.stdout.length === 0;
};

export const isIgnoredScratch = (root, folder, settings) => {
	const path = relative(
		realpathSync(root),
		resolvePhysicalPath(resolve(folder)),
	);
	const runGit = (args) =>
		spawnSync("git", args, { cwd: root, encoding: "utf8" });
	return checkScratchPath(path, settings, {
		hasIndex: () => hasGitTree(root),
		checkIgnore: (file) => runGit(["check-ignore", "-q", "--", file]),
		listIndexed: (file) => runGit(["ls-files", "-z", "--", file]),
	});
};

export const chooseScratchParent = (
	root,
	settings,
	{ requested, isIgnored = isIgnoredScratch },
) =>
	requested && isIgnored(root, requested, settings)
		? resolve(requested)
		: join(root, settings.defaultDirectory);

export const resolveScratchParent = (
	root,
	settings,
	environment = process.env,
) => {
	const folder = chooseScratchParent(root, settings, {
		requested: environment.TMPDIR,
	});

	mkdirSync(folder, { recursive: true });

	return folder;
};

/**
 * @param {string} root
 * @param {string} path
 * @param {{gitMarker: string, runGit?: typeof spawnSync}} settings
 */
export const isUnignoredSourceFolder = (
	root,
	path,
	{ gitMarker, runGit = spawnSync },
) => {
	if (!existsSync(join(root, gitMarker))) return false;

	const result = runGit(
		"git",
		["-C", root, "check-ignore", "-q", "--", path + "/"],
		{ encoding: "utf8" },
	);

	if (result.status === 0) return false;
	if (result.status === 1) return true;
	throw new Error(result.error?.message ?? result.stderr.trim());
};
