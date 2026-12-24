// Checks share the repository ignore rules and include only authored roots in repository-wide scans.
import { existsSync, readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { join, posix, relative } from "node:path";
import {
	isRelativePath,
	listDirectoryEntries,
	listSourceRecordNames,
} from "../../../src/shared/build/source-files.mjs";
import { listFileEntries } from "./source-entries.mjs";

const require = createRequire(import.meta.url);

const readIgnoreRules = (path) =>
	existsSync(path) ? readFileSync(path, "utf8") : undefined;

export const buildCheckFileReader = (
	root,
	settings,
	{ readRules = readIgnoreRules, readEntries = listDirectoryEntries } = {},
) => {
	const ignoreRules = readRules(join(root, settings.ignoreFile));
	const ignored =
		ignoreRules === undefined
			? undefined
			: require("ignore")({ ignoreCase: false }).add(ignoreRules);
	const hasMember = (path, directory) =>
		isRelativePath(path) &&
		!path.split("/").includes(settings.gitMarker) &&
		!ignored?.ignores(path + (directory ? "/" : ""));
	const listEntries = (folder) => {
		const path = relative(root, folder);

		if (path && !hasMember(path, true)) return [];

		return readEntries(folder).filter((entry) => {
			const directory = entry.isDirectory();

			return (
				(path || !directory || settings.rootFolders.has(entry.name)) &&
				hasMember(posix.join(path, entry.name), directory)
			);
		});
	};

	return {
		entries: listEntries,
		includes: hasMember,
		listSourceRecordFiles: (folder) =>
			listSourceRecordNames(listEntries(folder)),
		listFiles: (folder) => listFileEntries(folder, listEntries),
	};
};
