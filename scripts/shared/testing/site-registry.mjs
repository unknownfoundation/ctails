// Write the build root for a fixture from its page settings and the family paths.
import { existsSync, mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { SITE_REGISTRY_PATH } from "../../../src/shared/build/places.mjs";
import {
	DATA_FOLDER,
	FAMILY_ENTRIES,
	FAMILY_FOLDER,
	LOCALE_NAMESPACE_ALIASES,
	SITES,
	SOURCE_FOLDER,
} from "../../../src/sites.mjs";

// The fixture registry uses the same module contract as the normal build.
export const writeFixtureSiteRegistry = (
	root,
	{
		includeAllSites = false,
		onlyWithPageSettings = false,
		refresh = false,
	} = {},
	{
		hasPath = existsSync,
		list = readdirSync,
		createFolder = mkdirSync,
		write = writeFileSync,
	} = {},
) => {
	const registry = join(root, SITE_REGISTRY_PATH);
	if (!refresh && hasPath(registry)) return;
	const source = join(root, SOURCE_FOLDER);
	const sites = (hasPath(source) ? list(source) : []).filter((site) =>
		hasPath(join(source, site, "build/config.mjs")),
	);
	if (onlyWithPageSettings && !sites.length) return;
	const otherSites = includeAllSites
		? Object.keys(SITES).filter((site) => !sites.includes(site))
		: [];
	const lines = sites.map(
		(site, index) =>
			"import { PAGE_CONFIG as config" +
			index +
			" } from " +
			JSON.stringify("./" + site + "/build/config.mjs") +
			";",
	);
	const rows = new Map(
		sites.map((site, index) => {
			const config = "config" + index;
			const render = JSON.stringify("./" + site + "/build/render-pages.mjs");
			const registryPath = SOURCE_FOLDER + "/" + site + "/page-registry";
			const pageRegistry = JSON.stringify(
				registryPath +
					(hasPath(join(root, registryPath + ".mjs")) ? ".mjs" : ".json"),
			);
			return [
				site,
				JSON.stringify(site) +
					": { config: " +
					config +
					", pageRegistry: " +
					pageRegistry +
					", styles: " +
					config +
					".styles" +
					", screenStyles: " +
					config +
					".screenStyles" +
					", renderPages: async (settings, args) => (await import(" +
					render +
					")).renderPages?.(settings, args) ?? 0 }",
			];
		}),
	);
	for (const site of otherSites)
		rows.set(site, JSON.stringify(site) + ": { config: {} }");
	const orderedSites = [...new Set([...Object.keys(SITES), ...sites])].filter(
		(site) => rows.has(site),
	);
	createFolder(dirname(registry), { recursive: true });
	write(
		registry,
		[
			...lines,
			...[
				["SOURCE_FOLDER", SOURCE_FOLDER],
				["FAMILY_FOLDER", FAMILY_FOLDER],
				["DATA_FOLDER", DATA_FOLDER],
				["FAMILY_ENTRIES", FAMILY_ENTRIES],
			].map(
				([name, value]) =>
					"export const " + name + " = " + JSON.stringify(value) + ";",
			),
			"export const LOCALE_NAMESPACE_ALIASES = " +
				JSON.stringify(LOCALE_NAMESPACE_ALIASES) +
				";",
			"export const SITES = {" +
				orderedSites.map((site) => rows.get(site)).join(",\n") +
				"};",
		].join("\n"),
	);
};
