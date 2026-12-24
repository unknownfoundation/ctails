// Read the runtime resource addresses the site writes into page markup and loader parts.
import { FAMILY_GLOBAL_NAME } from "../../../src/shared/consts/family-global.mjs";
import { existsSync, readFileSync } from "node:fs";
import { basename, dirname, join, resolve, sep } from "node:path";
import { gunzipSync } from "node:zlib";
import { parseHtml, listMarkupNodes } from "../../../src/shared/build/html.mjs";
import { readLogicalScriptAddress } from "./script-addresses.mjs";
import {
	listCssResources,
	calculateFirstLoadWeight,
} from "./first-load-weight.mjs";

const WHITESPACE_SEPARATOR = /\s+/;

const LAST_PATH_MEMBER = /[^/]*$/;

const PART = new RegExp(
	String.raw`^window\.${FAMILY_GLOBAL_NAME}\.parts\.register\("[a-z0-9-]+",([\s\S]*)\);\s*$`,
);

const LOCAL = /^(?![\w+.-]+:|\/\/|#).+/;

const physicalGraphFiles = {
	hasFile: existsSync,
	readText: (path) => readFileSync(path, "utf8"),
};

const readPartContent = (file, { hasFile, readText }) => {
	if (!hasFile(file)) return null;

	// Read the JSON payload without executing a script from a reference build.
	const payload = PART.exec(readText(file))?.[1];

	return payload === undefined ? null : JSON.parse(payload);
};

const listSearchImages = (content) => {
	return (content?.areas ?? []).flatMap((area) =>
		area.cards.flatMap((card) =>
			[...listMarkupNodes(parseHtml(card.html))]
				.map((node) => node.attributes?.src)
				.filter(Boolean),
		),
	);
};

const listQuizImages = (content, maxOutputLength) => {
	if (typeof content !== "string") return [];

	const record = JSON.parse(
		gunzipSync(Buffer.from(content, "base64"), {
			maxOutputLength,
		}),
	);

	return Object.values(record.services)
		.map((service) => service.iconSrc)
		.filter(Boolean);
};

const buildListedImageLookup = (dist, read, files) => {
	const cachedImages = new Map();

	return (page, path) => {
		const file = path.startsWith("/")
			? join(dist, path)
			: resolve(dirname(page), path);

		if (!file.startsWith(dist + sep)) return [];
		if (!cachedImages.has(file))
			cachedImages.set(file, [...new Set(read(readPartContent(file, files)))]);

		return cachedImages.get(file);
	};
};

const writePartReferences = (
	attributes,
	page,
	{ urls, resources, partFiles, searchResources },
) => {
	const index = attributes["data-part-list"];

	if (index) urls.push(index);
	if (attributes["data-board-views"]) urls.push(attributes["data-board-views"]);

	const base = index
		? index.replace(LAST_PATH_MEMBER, "")
		: attributes["data-base"];
	const name = attributes["data-part"];

	if (base && name) {
		const part = base + (partFiles.get(name) ?? `${name}.js`);
		urls.push(
			part,
			index || base + resources.partDelivery.scriptIndex,
			base + resources.partDelivery.jsonIndex,
		);
		if (attributes["data-loader"]) urls.push(attributes["data-loader"]);
		if (attributes["data-part"] === "search-index" && attributes["data-home"]) {
			const home = attributes["data-home"].replace(LAST_PATH_MEMBER, "");
			urls.push(
				...searchResources(page, part)
					.filter((url) => LOCAL.test(url))
					.map((url) => home + url),
			);
		}
	}
};

export const listVisualReferences = (node) => {
	const { attributes } = node;
	const urls = [];

	if (attributes.style) urls.push(...listCssResources(attributes.style));
	if (node.name === "style")
		urls.push(
			...listCssResources(
				node.children.map((child) => child.text ?? "").join(""),
			),
		);
	if (attributes.srcset && !attributes.srcset.includes("data:")) {
		urls.push(
			...attributes.srcset
				.split(",")
				.map((candidate) => candidate.trim().split(WHITESPACE_SEPARATOR)[0]),
		);
	}
	if (attributes.poster) urls.push(attributes.poster);
	if (node.name === "image" || node.name === "use")
		urls.push(attributes.href ?? attributes["xlink:href"] ?? "");

	return urls;
};

const buildRuntimeResourceLookup = (
	dist,
	manifest,
	{ resources, assets, files },
) => {
	const partRoot = manifest.parts?.out;
	const partIndex =
		partRoot && join(dist, partRoot, resources.partDelivery.jsonIndex);
	const parts =
		partIndex && files.hasFile(partIndex)
			? JSON.parse(files.readText(partIndex)).parts
			: (manifest.parts?.files ?? []).map(({ name }) => ({
					name,
					file: `${name}.js`,
				}));
	const partFiles = new Map(parts.map(({ name, file }) => [name, file]));
	const searchResources = buildListedImageLookup(dist, listSearchImages, files);
	const quizResources = buildListedImageLookup(
		dist,
		(content) => listQuizImages(content, resources.maxPartBytes),
		files,
	);

	const listReferences = (node, page) => {
		const attributes = node.attributes;
		const urls = listVisualReferences(node);

		writePartReferences(attributes, page, {
			urls,
			resources,
			partFiles,
			searchResources,
		});
		if (
			partRoot &&
			node.name === "html" &&
			attributes["data-product"] === resources.packedQuizProduct
		) {
			const folder = `/${partRoot}/`;
			urls.push(
				attributes["data-part-list"] ||
					folder + resources.partDelivery.scriptIndex,
				folder + resources.partDelivery.jsonIndex,
			);
			for (const { file } of parts)
				urls.push(folder + file, ...quizResources(page, folder + file));
		}
		if (node.name === "script" && attributes.id === "snd-data") {
			const { products } = JSON.parse(
				node.children.map((child) => child.text).join(""),
			);
			urls.push(...products.map((product) => product.script));
		}
		if (
			node.name === "script" &&
			attributes.src &&
			readLogicalScriptAddress(basename(attributes.src)) ===
				basename(manifest.scripts?.out ?? "") &&
			basename(page) === resources.landingPage
		) {
			// Forest chooses the portrait at runtime, so its resource reader needs a different witness from markup.
			urls.push(
				...(manifest.dist?.files ?? [])
					.filter((file) => file.startsWith(assets.portraits.delivered))
					.map((file) => `/${file}`),
			);
		}

		return urls;
	};

	return listReferences;
};

export const buildPageResourceGraph = (
	dist,
	manifest,
	{ resources, assets, files = physicalGraphFiles },
) => {
	const dependencies = new Map();
	const pageResources = buildRuntimeResourceLookup(dist, manifest, {
		resources,
		assets,
		files,
	});

	return (page) =>
		calculateFirstLoadWeight(page, {
			dist,
			dependencies,
			pageResources,
			includeFonts: true,
			readText: files.readText,
			readFileSize: files.readFileSize,
		});
};
