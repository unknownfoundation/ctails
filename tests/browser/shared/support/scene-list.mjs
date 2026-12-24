import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { ROOT } from "../../../../scripts/shared/testing/roots.mjs";

const LISTS = {
	motion: ["motion", "scenes.json"],
	journeys: ["journeys", "journeys.json"],
	"page-facts": ["pages", "page-facts.json"],
};

const readList = (site, kind) => {
	const [folder, name] = LISTS[kind];
	const file = join(ROOT, "tests/browser", site, folder, name);
	return existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : null;
};

// The list of a kind for a site: tests/browser/<site>/<folder>/<file>. The kind `presses` is the compatibility route of
// the unit tests that check each press of a scene against the built pages: the steps of the site's journeys and page facts.
export const readSceneList = (site, kind, { required = false } = {}) => {
	if (kind === "presses") {
		const scenes = ["journeys", "page-facts"]
			.flatMap((own) => readList(site, own) ?? [])
			.filter((entry) => Array.isArray(entry.steps));
		if (required && !scenes.length) throw new Error(`no scenes for ${site}`);
		return scenes;
	}
	const list = readList(site, kind);
	if (list === null && required) throw new Error(`no ${kind} list for ${site}`);
	return list ?? [];
};
