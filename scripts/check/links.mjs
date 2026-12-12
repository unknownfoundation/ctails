// Relative page destinations resolve and public builds follow the family source-link contract; exceptions name exact occurrences.
// The links check: every relative link of a built page to a page (an `.html` file, of its own site or another) leads to
// a file a site's build wrote, and its `#id`, where it has one, to an element of that page. With --assembled it reads
// the assembled site, including its front door. With no folder it reads the union of the app builds,
// including the separate design sheets. A link to a page that
// no site builds, and an anchor its page holds no element of, are findings, each with the page and the link.
//
// Destination resolution covers the relative HTML links in assembled output or the union of built applications.
// The family source-link check also reads the public product builds and their declared runtime markup. Resources
// that are neither links to pages nor source links belong to the distribution step.
//   node scripts/check/links.mjs [<site>] [--assembled=<folder>] [--root=<folder>]
import { statSync } from "node:fs";
import { join, posix, resolve } from "node:path";
import {
	pathExists,
	ROOT,
	APPS,
	only,
	rel,
	read,
	walk,
	report,
} from "./lib.mjs";
import { inspectSourceLinks } from "./source-links/source-links.mjs";

const DIST = "dist";
const PAGE = /\.html$/;
const HREF = /\shref="([^"]*)"/g;
const ID = /\sid="([^"]+)"/g;
// a link out, a link within the page, an address of the site's own root, or a gap waiting for its address
const NOT_A_PAGE_LINK = /^(?:[a-z][a-z0-9+.-]*:|#|\/|\[)/i;
const ANCHOR = "#",
	QUERY = "?";

const findings = [];
let pagesRead = 0;
let linksRead = 0;
// the ids of a built page, by its path under the built root, each page read once
const idsOf = new Map();

const folder = process.argv
	.slice(2)
	.find((arg) => arg.startsWith("--assembled="));
if (folder === "--assembled=") {
	console.error("links: --assembled needs a folder");
	process.exit(2);
}
const assembled = folder && resolve(folder.slice("--assembled=".length));
const dist = assembled ?? join(ROOT, DIST);
const builtFile = (path) => join(dist, path);

function pageIds(path) {
	if (!idsOf.has(path))
		idsOf.set(
			path,
			new Set([...read(builtFile(path)).matchAll(ID)].map((m) => m[1])),
		);
	return idsOf.get(path);
}

const roots = assembled ? [dist] : APPS.map((site) => join(dist, site));
for (const root of roots) {
	for (const file of walk(root, (name) => PAGE.test(name))) {
		const from = posix.relative(
			dist.split("\\").join("/"),
			file.split("\\").join("/"),
		);
		if (assembled && only && from.split("/")[0] !== only) continue;
		pagesRead++;
		for (const [, href] of read(file).matchAll(HREF)) {
			if (NOT_A_PAGE_LINK.test(href)) continue;
			const [address, anchor = null] = href.split(ANCHOR);
			const path = address.split(QUERY)[0];
			if (!PAGE.test(path)) continue;
			linksRead++;
			const target = posix.normalize(posix.join(posix.dirname(from), path));
			if (
				target.startsWith("..") ||
				!statSync(builtFile(target), { throwIfNoEntry: false })?.isFile()
			) {
				findings.push(
					`${rel(file)}: links to ${href}, a page no site builds (${target})`,
				);
				continue;
			}
			const id = anchor === null ? "" : decodeURIComponent(anchor);
			if (id && !pageIds(target).has(id))
				findings.push(
					`${rel(file)}: links to ${href}, and ${target} holds no element #${id}`,
				);
		}
	}
}

const products = APPS.filter((site) =>
	pathExists(join(ROOT, "src", site, "pages/config.mjs")),
);
const sources = await inspectSourceLinks({ sites: products, assembled });
report(
	"links",
	[...findings, ...sources.findings],
	[
		[pagesRead, "built pages", "no site has a built page (build the sites)"],
		[linksRead, "links to pages", "no built page links to a page"],
		...sources.reads,
	],
);
