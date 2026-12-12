// The product script's bytes depend on its entry, registered queries and keyboard maps.
import { FAMILY_ENTRIES, SOURCE_FOLDER } from "./places.mjs";
import { join } from "node:path";
import { openSourceFiles } from "../repository/source-files.mjs";
import { browserBundle } from "./browser-bundle.mjs";
import { readRegisteredQueries } from "./registered-queries.mjs";
import { reviewQuerySource } from "./review-addresses.mjs";

function projectPageSettings(sources, site) {
	const bindings = (path) =>
		JSON.parse(sources.read(path, "utf8")).keys.map(({ keys, action }) => ({
			keys,
			action,
		}));
	const pagesPath = join(SOURCE_FOLDER, site, "pages.json");
	const pageParams = [
		...readRegisteredQueries(pagesPath, sources.read).pageParams,
	].sort();
	return {
		familyBindings: bindings(FAMILY_ENTRIES.keyboard),
		productBindings: bindings(
			join(SOURCE_FOLDER, site, "config", "keyboard.json"),
		),
		params: Object.fromEntries(pageParams.map((name) => [name, name])),
	};
}

export function productPageBundle(
	root,
	site,
	{ entry, out },
	environment,
	{ minify } = {},
) {
	const settings = projectPageSettings(openSourceFiles(root), site);
	const contents = `import { startPage } from "./${entry}";\nstartPage({ ...${JSON.stringify(settings)}, reviewQuery: ${reviewQuerySource(environment)} });`;
	return browserBundle(root, { contents, output: out, minify });
}
