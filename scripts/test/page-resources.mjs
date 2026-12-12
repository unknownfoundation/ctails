// Read the runtime resource addresses the site writes into page markup and loader parts.
import { existsSync, readFileSync } from "node:fs";
import { basename, dirname, join, resolve, sep } from "node:path";
import { gunzipSync } from "node:zlib";
import { parse, walk } from "../check/html.mjs";
import { cssResources, firstLoad } from "../lib/first-load.mjs";

const PART = /^window\.CTales\.parts\.register\("[a-z0-9-]+",([\s\S]*)\);\s*$/;
const MAX_UNCOMPRESSED_BYTES = 16 * 1024 * 1024;
const LOCAL = /^(?![\w+.-]+:|\/\/|#).+/;

function partContent(file) {
	if (!existsSync(file)) return null;
	// Read the JSON payload without executing a script from a reference build.
	const payload = PART.exec(readFileSync(file, "utf8"))?.[1];
	return payload === undefined ? null : JSON.parse(payload);
}

function searchImages(content) {
	return (content?.areas ?? []).flatMap((area) =>
		area.cards.flatMap((card) =>
			[...walk(parse(card.html))]
				.map((node) => node.attributes?.src)
				.filter(Boolean),
		),
	);
}

function quizImages(content) {
	if (typeof content !== "string") return [];
	const record = JSON.parse(
		gunzipSync(Buffer.from(content, "base64"), {
			maxOutputLength: MAX_UNCOMPRESSED_BYTES,
		}),
	);
	return Object.values(record.services)
		.map((service) => service.iconSrc)
		.filter(Boolean);
}

function listedImages(dist, read) {
	const cache = new Map();
	return (page, path) => {
		const file = path.startsWith("/")
			? join(dist, path)
			: resolve(dirname(page), path);
		if (!file.startsWith(dist + sep)) return [];
		if (!cache.has(file))
			cache.set(file, [...new Set(read(partContent(file)))]);
		return cache.get(file);
	};
}

function runtimeResources(dist, manifest) {
	const partRoot = manifest.parts?.out;
	const partIndex = partRoot && join(dist, partRoot, "parts.json");
	const parts =
		partIndex && existsSync(partIndex)
			? JSON.parse(readFileSync(partIndex, "utf8")).parts.map(
					({ file }) => file,
				)
			: (manifest.parts?.files ?? []).map(({ name }) => name + ".js");
	const searchResources = listedImages(dist, searchImages);
	const quizResources = listedImages(dist, quizImages);
	return function references(node, page) {
		const attrs = node.attributes;
		const urls = [];
		if (attrs.style) urls.push(...cssResources(attrs.style));
		if (node.name === "style")
			urls.push(
				...cssResources(
					node.children.map((child) => child.text ?? "").join(""),
				),
			);
		if (attrs.srcset && !attrs.srcset.includes("data:")) {
			urls.push(
				...attrs.srcset
					.split(",")
					.map((candidate) => candidate.trim().split(/\s+/)[0]),
			);
		}
		if (attrs.poster) urls.push(attrs.poster);
		if (node.name === "image" || node.name === "use")
			urls.push(attrs.href ?? attrs["xlink:href"] ?? "");
		if (attrs["data-base"] && attrs["data-part"]) {
			const base = attrs["data-base"];
			const part = base + attrs["data-part"] + ".js";
			urls.push(part, base + "parts.js", base + "parts.json");
			if (attrs["data-loader"]) urls.push(attrs["data-loader"]);
			if (attrs["data-part"] === "search-index" && attrs["data-home"]) {
				const home = attrs["data-home"].replace(/[^/]*$/, "");
				urls.push(
					...searchResources(page, part)
						.filter((url) => LOCAL.test(url))
						.map((url) => home + url),
				);
			}
		}
		if (
			partRoot &&
			node.name === "html" &&
			attrs["data-product"] === "cloudballoon"
		) {
			const folder = "/" + partRoot + "/";
			urls.push(folder + "parts.js", folder + "parts.json");
			for (const file of parts)
				urls.push(folder + file, ...quizResources(page, folder + file));
		}
		if (node.name === "script" && attrs.id === "snd-data") {
			const { products } = JSON.parse(
				node.children.map((child) => child.text).join(""),
			);
			urls.push(...products.map((product) => product.script));
		}
		if (
			node.name === "script" &&
			attrs.src &&
			basename(attrs.src) === basename(manifest.scripts?.out ?? "") &&
			basename(page) === "index.html"
		) {
			// The Forest bundle chooses portraits after Start. The other consumers name their runtime URLs in markup.
			urls.push(
				...(manifest.dist?.files ?? [])
					.filter((file) => file.startsWith("shared/animals/"))
					.map((file) => "/" + file),
			);
		}
		return urls;
	};
}

export function pageResourceGraph(dist, manifest) {
	const dependencies = new Map();
	const pageResources = runtimeResources(dist, manifest);
	return (page) =>
		firstLoad(page, { dist, dependencies, pageResources, includeFonts: true });
}
