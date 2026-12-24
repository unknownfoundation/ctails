import { gzipSync } from "node:zlib";
import { parseHtml } from "../../../../src/shared/build/html.mjs";
import { BUILT_EVIDENCE } from "../../../check/built-evidence/settings.mjs";
import { FAMILY_GLOBAL_NAME } from "../../../../src/shared/consts/family-global.mjs";

const makePage = (site, id, words) => {
	const file = `dist/${site}/index.html`;
	const text = `<!doctype html><script id="${id}" type="application/json">${JSON.stringify(words)}</script>`;
	return { file, path: file, kind: "html", text, tree: parseHtml(text) };
};

const makeAsset = (site, name, text) => {
	const file = `dist/${site}/parts/${name}`;
	return { file, path: file, kind: "js", text };
};

const makePart = (site, name, content) =>
	makeAsset(
		site,
		`${name}.js`,
		`window.${FAMILY_GLOBAL_NAME}.parts.register(${JSON.stringify(name)},${JSON.stringify(content)});`,
	);

export const buildBrowserSourceInputs = (site, values) => {
	if (site === "cloudballoon") {
		const { words, storage } = values.balloon;
		const compressed = gzipSync(JSON.stringify(storage)).toString("base64");
		return {
			site,
			pages: [makePage(site, "script-words", words)],
			assets: [
				makeAsset(
					site,
					BUILT_EVIDENCE.partDelivery.scriptIndex,
					`window.${FAMILY_GLOBAL_NAME}.parts.declare([{name:"storage"}]);`,
				),
				makePart(site, "storage", compressed),
			],
		};
	}
	if (site === "cloudforest") {
		const { pageWords, tableWords, deck } = values.forest;
		return {
			site,
			pages: [makePage(site, "words", pageWords)],
			assets: [
				makePart(site, "table", { words: tableWords }),
				makePart(site, "deck-storage", deck),
			],
		};
	}
	return {
		site,
		pages: [makePage(site, "words", {})],
		assets: [],
	};
};
