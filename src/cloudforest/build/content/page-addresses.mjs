// Build address readers use the site's registered page, query names and review states.

import { join } from "node:path";
import { readPageRegistry } from "../../../shared/build/read-page-registry.mjs";
import { buildSourceFileReader } from "../../../shared/build/source-files.mjs";
import { HOME_ADDRESS, REPOSITORY_ROOT, siteSourceFolder } from "../paths.mjs";

let registry;

let parameterNames;

export const readForestPageRegistry = () => {
	registry ??= readPageRegistry(
		join(siteSourceFolder, "page-registry.mjs"),
		buildSourceFileReader(REPOSITORY_ROOT).read,
	);
	return registry;
};

export const readForestParameterNames = () => {
	const { pages } = readForestPageRegistry();
	parameterNames ??= Object.freeze(
		Object.fromEntries(
			Object.keys(pages[HOME_ADDRESS].params).map((name) => [name, name]),
		),
	);
	return parameterNames;
};
