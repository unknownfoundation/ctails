// Write the build root for a fixture from its page settings and the family paths.
import { existsSync, mkdirSync, readdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { SITE_REGISTRY_PATH } from "../../scripts/build/places.mjs";
import {
	DATA_FOLDER,
	FAMILY_ENTRIES,
	FAMILY_FOLDER,
	SITES,
	SOURCE_FOLDER,
} from "../../src/sites.mjs";

// The fixture registry uses the same module contract as the normal build.
export function writeFixtureSiteRegistry(
	root,
	{
		includeAllSites = false,
		onlyWithPageSettings = false,
		refresh = false,
	} = {},
) {
	const registry = join(root, SITE_REGISTRY_PATH);
	if (!refresh && existsSync(registry)) return;
	const source = join(root, SOURCE_FOLDER);
	const sites = (existsSync(source) ? readdirSync(source) : []).filter((site) =>
		existsSync(join(source, site, "pages/config.mjs")),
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
			JSON.stringify("./" + site + "/pages/config.mjs") +
			";",
	);
	const rows = new Map(
		sites.map((site, index) => {
			const config = "config" + index;
			const render = JSON.stringify("./" + site + "/pages/render-pages.mjs");
			return [
				site,
				JSON.stringify(site) +
					": { config: " +
					config +
					", scripts: " +
					config +
					".scripts, styles: " +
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
	mkdirSync(dirname(registry), { recursive: true });
	writeFileSync(
		registry,
		[
			...lines,
			...Object.entries({
				SOURCE_FOLDER,
				FAMILY_FOLDER,
				DATA_FOLDER,
				FAMILY_ENTRIES,
			}).map(
				([name, value]) =>
					"export const " + name + " = " + JSON.stringify(value) + ";",
			),
			"export const SITES = {" +
				orderedSites.map((site) => rows.get(site)).join(",\n") +
				"};",
		].join("\n"),
	);
}
