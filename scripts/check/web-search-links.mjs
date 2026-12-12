// Hold the search address in shared config and check the placement of links in built documents.
//   node scripts/check/web-search-links.mjs [<site>] [--root=<folder>]
import { pathToFileURL } from "node:url";
import { readDist, readParts, realContext } from "./built.mjs";
import { APPS, ROOT, read, rel, report, walk } from "./lib.mjs";
import { openSourceFiles } from "../repository/source-files.mjs";
import { partMarkup } from "./texts/parts.mjs";
import {
	WEB_SEARCH_CONFIG_PATH,
	findWebSearchHostFaults,
	findWebSearchPlacementFaults,
} from "./web-search-links/inspect.mjs";

const { WEB_SEARCH_URL_PREFIX: search, WEB_SEARCH_ENABLED: enabled } =
	await import(
		pathToFileURL(openSourceFiles(ROOT).locate(WEB_SEARCH_CONFIG_PATH))
	);
const files = walk(ROOT, (name) => /\.(?:m?js|json|html|css|md|py)$/.test(name))
	.map((file) => ({ path: rel(file), text: read(file) }))
	// Generated reference pages contain the renderer’s output inside their specimen payload.
	.filter(({ path }) => !/^docs\/[^/]+\/ui-design-system\.html$/.test(path));
const findings = findWebSearchHostFaults(files, new URL(search).hostname);
let pages = 0;
let fragments = 0;

function inspectDocuments(site, documents) {
	for (const { path, tree } of documents) {
		findings.push(
			...findWebSearchPlacementFaults({ site, tree, enabled, search }).map(
				(fault) => path + ":" + fault,
			),
		);
	}
}

for (const site of APPS) {
	const built = readDist(site);
	if (!built.pages.length) findings.push(site + ": no built pages");
	pages += built.pages.length;
	inspectDocuments(site, built.pages);
	if (site === "cloudballoon" || site === "cloudforest") {
		const parts = readParts(
			site,
			built.assets,
			partMarkup,
			realContext(site),
			findings,
		);
		fragments += parts.documents.length;
		inspectDocuments(site, parts.documents);
	}
}
report("web-search-links", findings, [
	[files.length, "source files"],
	[pages, "pages", "build the selected products first"],
	[fragments, "interactive loader fragments"],
]);
