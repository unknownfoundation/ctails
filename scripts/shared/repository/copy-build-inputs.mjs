// A build in a scratch copy leaves the repository's own dist folder as it stands.
import { cpSync, mkdirSync } from "node:fs";
import { dirname, join, relative } from "node:path";
import { SITE_REGISTRY_PATH } from "../../../src/shared/build/places.mjs";

const BUILD_FILES = Object.freeze([
	"scripts",
	"package.json",
	"LICENSE",
	"LICENSE-CONTENT",
]);

export const copyBuildInputs = (
	{ root, scratch, sources, layout, files = BUILD_FILES, excludedFile },
	{ copy = cpSync, makeDirectory = mkdirSync } = {},
) => {
	const { sourceFolder, familyFolder, dataFolder, products } = layout;
	const writeSourceFolder = (folder) => {
		if (!sources.hasDirectory(folder)) {
			copy(sources.resolvePhysicalFile(folder), join(scratch, folder), {
				recursive: true,
				dereference: true,
			});

			return;
		}
		makeDirectory(join(scratch, folder), { recursive: true });
		for (const entry of sources.entries(folder)) {
			const logical = join(folder, entry.name);
			if (entry.isDirectory()) {
				writeSourceFolder(logical);
			} else {
				const physical = sources.resolvePhysicalFile(logical);
				const destination = join(scratch, relative(root, physical));
				makeDirectory(dirname(destination), { recursive: true });
				copy(physical, destination, { recursive: true, dereference: true });
			}
		}
	};
	for (const folder of [
		familyFolder,
		...products.map((product) => join(sourceFolder, product)),
		dataFolder,
	]) {
		if (sources.hasDirectory(folder)) writeSourceFolder(folder);
	}
	const excludedPath = excludedFile && join(root, excludedFile);
	for (const input of [SITE_REGISTRY_PATH, ...files])
		copy(join(root, input), join(scratch, input), {
			recursive: true,
			dereference: true,
			filter: (source) => source !== excludedPath,
		});
};
