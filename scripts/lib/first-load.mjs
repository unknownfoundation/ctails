// Walk a built page's local first-load resources. Share the reference cache between pages of the same dist.
import { existsSync, readFileSync, statSync } from "node:fs";
import { dirname, extname, join, resolve, sep } from "node:path";
import { parse, walk as nodes } from "../check/html.mjs";

const FONT = /\.(?:woff2?|[ot]tf|eot)$/i;
const REMOTE = /^(?:[\w+.-]+:|\/\/)/;
const CSS_URL =
	/url\(\s*(?<quote>['"]?)(?<url>[^'")]+)\k<quote>\s*\)|@import\s+(?<delimiter>['"])(?<sheet>[^'"]+)\k<delimiter>/g;

export function cssResources(text) {
	return [...text.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(CSS_URL)].map(
		(match) => match.groups.url ?? match.groups.sheet,
	);
}

function resources(file, { includeLazyImages, pageResources }) {
	if (extname(file) === ".css") return cssResources(readFileSync(file, "utf8"));
	if (extname(file) !== ".html") return [];
	const urls = [];
	for (const node of nodes(parse(readFileSync(file, "utf8")))) {
		const attrs = node.attributes;
		if (!attrs) continue;
		const deferred =
			node.name === "img" && attrs.loading?.toLowerCase() === "lazy";
		if (attrs.src && (includeLazyImages || !deferred)) urls.push(attrs.src);
		if (
			node.name === "link" &&
			/\b(?:stylesheet|icon|preload|modulepreload)\b/.test(attrs.rel ?? "") &&
			attrs.href
		)
			urls.push(attrs.href);
		if (node.name === "use" && attrs.href) urls.push(attrs.href);
		if (pageResources) urls.push(...pageResources(node, file));
	}
	return urls;
}

export function firstLoad(
	page,
	{
		dist,
		dependencies = new Map(),
		includeFonts = false,
		includeLazyImages = true,
		pageResources,
	},
) {
	const sizes = new Map();
	const missing = [];
	function visit(file) {
		if (sizes.has(file)) return;
		if (
			!file.startsWith(dist + sep) ||
			!existsSync(file) ||
			!statSync(file).isFile()
		) {
			missing.push(file);
			return;
		}
		if (!includeFonts && FONT.test(file)) return;
		sizes.set(file, statSync(file).size);
		if (!dependencies.has(file))
			dependencies.set(
				file,
				resources(file, { includeLazyImages, pageResources }),
			);
		for (const url of dependencies.get(file)) {
			const path = url.split(/[?#]/)[0];
			if (!path || REMOTE.test(path)) continue;
			const local = decodeURIComponent(path);
			visit(
				local.startsWith("/")
					? join(dist, local)
					: resolve(dirname(file), local),
			);
		}
	}
	visit(page);
	const bytes = [...sizes.values()].reduce((sum, size) => sum + size, 0);
	return { sizes, missing, bytes };
}
