// Command discovery includes products in the source tree, data and delivered output.
import { existsSync, readdirSync, statSync } from "node:fs";
import { join, posix } from "node:path";
import {
	readSourceFolder,
	readDataFolder,
	FAMILY_OUTPUT_FOLDER,
} from "../../../src/shared/build/places.mjs";
import { readSourcePopulation } from "../../../src/shared/build/source-files.mjs";
import { isUnignoredSourceFolder } from "./repository-scratch.mjs";
import { calculateTextOrder } from "./calculate-text-order.mjs";

const readDirectories = (folder) =>
	existsSync(folder) ? readdirSync(folder, { withFileTypes: true }) : [];

export const requireBuildManifest = (root, manifestFile) => {
	const manifest = join(root, manifestFile);

	// npm searches ancestors when an input copy has no manifest of its own.
	if (!statSync(manifest, { throwIfNoEntry: false })?.isFile())
		throw new Error(`${manifest}: missing build manifest`);
};

export const readProductsInFolders = (
	root,
	settings,
	{
		includesSourceDirectory,
		sourceFolder = readSourceFolder(),
		dataFolder = readDataFolder(),
		readEntries = readDirectories,
		hasPath = existsSync,
	} = {},
) => {
	const products = [sourceFolder, dataFolder].flatMap((domain) => {
		const folder = join(root, domain);

		return readEntries(folder)
			.filter((entry) => {
				if (
					!entry.isDirectory() ||
					settings.nonProductFolders.includes(entry.name)
				)
					return false;

				const path = posix.join(domain, entry.name);

				return !includesSourceDirectory || includesSourceDirectory(path);
			})
			.map((entry) => entry.name);
	});
	const output = join(root, settings.layout.distributionFolder);
	const built = readEntries(output)
		.filter(
			(entry) =>
				entry.isDirectory() &&
				entry.name !== FAMILY_OUTPUT_FOLDER &&
				(!includesSourceDirectory ||
					products.includes(entry.name) ||
					!hasPath(join(root, sourceFolder, entry.name))),
		)
		.map((entry) => entry.name);

	return [...new Set([...products, ...built])].sort(calculateTextOrder);
};

export const listDiscoveredProducts = (
	root,
	settings,
	population = readSourcePopulation(root),
) => {
	return readProductsInFolders(root, settings, {
		includesSourceDirectory:
			population &&
			((path) =>
				population.directories.has(path) ||
				isUnignoredSourceFolder(root, path, settings.scratch)),
	});
};

export const listCheckProducts = (root, settings, files) => {
	return readProductsInFolders(root, settings, {
		...files,
		includesSourceDirectory: (path) => files.includes(path, true),
	});
};
