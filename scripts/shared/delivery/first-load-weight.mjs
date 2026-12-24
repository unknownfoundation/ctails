// Share resource identities within one distribution so repeated page references retain the same weight.
import { existsSync, readFileSync, statSync } from "node:fs";
import { dirname, extname, join, resolve, sep } from "node:path";
import {
	parseHtml,
	listMarkupNodes as nodes,
} from "../../../src/shared/build/html.mjs";

const FIRST_LOAD_LINK_RELATION =
	/\b(?:stylesheet|icon|preload|modulepreload)\b/;

const QUERY_OR_FRAGMENT = /[?#]/;

const FONT = /\.(?:woff2?|[ot]tf|eot)$/i;

const REMOTE = /^(?:[\w+.-]+:|\/\/)/;

const CSS_URL =
	/url\(\s*(?<quote>['"]?)(?<url>[^'")]+)\k<quote>\s*\)|@import\s+(?<delimiter>['"])(?<sheet>[^'"]+)\k<delimiter>/g;

export const listCssResources = (text) => {
	return [...text.replace(/\/\*[\s\S]*?\*\//g, "").matchAll(CSS_URL)].map(
		(match) => match.groups.url ?? match.groups.sheet,
	);
};

const listFileResources = (
	file,
	{ includeLazyImages, pageResources, readText },
) => {
	if (extname(file) === ".css") return listCssResources(readText(file));
	if (extname(file) !== ".html") return [];

	const urls = [];

	for (const node of nodes(parseHtml(readText(file)))) {
		const attributes = node.attributes;
		if (!attributes) continue;
		const deferred =
			node.name === "img" && attributes.loading?.toLowerCase() === "lazy";
		if (attributes.src && (includeLazyImages || !deferred))
			urls.push(attributes.src);
		if (
			node.name === "link" &&
			FIRST_LOAD_LINK_RELATION.test(attributes.rel ?? "") &&
			attributes.href
		)
			urls.push(attributes.href);
		if (node.name === "use" && attributes.href) urls.push(attributes.href);
		if (pageResources) urls.push(...pageResources(node, file));
	}

	return urls;
};

export const calculateFirstLoadWeight = (
	page,
	{
		dist,
		dependencies = new Map(),
		includeFonts = false,
		includeLazyImages = true,
		pageResources,
		readText = (file) => readFileSync(file, "utf8"),
		readFileSize = (file) => {
			if (existsSync(file) && statSync(file).isFile())
				return statSync(file).size;
		},
	},
) => {
	const sizes = new Map();
	const missingPaths = [];
	const readBranch = (file) => {
		if (sizes.has(file)) return;
		const size = file.startsWith(dist + sep) ? readFileSize(file) : undefined;
		if (size === undefined) {
			missingPaths.push(file);

			return;
		}
		if (!includeFonts && FONT.test(file)) return;
		sizes.set(file, size);
		if (!dependencies.has(file))
			dependencies.set(
				file,
				listFileResources(file, { includeLazyImages, pageResources, readText }),
			);
		for (const url of dependencies.get(file)) {
			const path = url.split(QUERY_OR_FRAGMENT)[0];
			if (!path || REMOTE.test(path)) continue;
			const local = decodeURIComponent(path);
			readBranch(
				local.startsWith("/")
					? join(dist, local)
					: resolve(dirname(file), local),
			);
		}
	};

	readBranch(page);

	const bytes = [...sizes.values()].reduce((sum, size) => sum + size, 0);

	return { sizes, missing: missingPaths, bytes };
};
