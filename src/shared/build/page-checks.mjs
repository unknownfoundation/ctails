// Page builders share one validator so their markup obeys the same delivery laws.
import { parseHtml, listMarkupNodes } from "./html.mjs";

const slot = /\{\w+\}/g;

const figure = /\d/;

const ariaIds = ["aria-describedby", "aria-labelledby", "aria-controls"];

const label = / data-label(?:-aria)?="([^"]+)"/g;

const linkOut = /<a [^>]*href="https?:[^"]*"[^>]*>/g;

const noopener = /\brel="(?:[^"]*\s)?noopener(?:\s[^"]*)?"/;

const noreferrer = /\brel="(?:[^"]*\s)?noreferrer(?:\s[^"]*)?"/;

const wordSpace = /\s+/;

const SHOWN = 80;

const checkAriaReferences = (elements, elementIds, { at, warn }) => {
	for (const { attributes } of elements)
		for (const attribute of ariaIds) {
			for (const id of (attributes[attribute] ?? "")
				.split(wordSpace)
				.filter(Boolean)) {
				if (!elementIds.has(id)) warn(`${at}an aria reference to no id ${id}`);
			}
		}
};

const checkDeliveryWarnings = (html, leftBehind, { at, warn }) => {
	for (const left of leftBehind)
		if (html.includes(left)) warn(`${at}left behind: ${left}`);
	for (const [linkTag] of html.matchAll(linkOut))
		if (
			!(
				linkTag.includes('target="_blank"') &&
				noopener.test(linkTag) &&
				noreferrer.test(linkTag)
			)
		)
			warn(`${at}a link out without a new tab: ${linkTag.slice(0, SHOWN)}`);
};

export const checkFiguresInWords = (words, names, warn) => {
	for (const [key, value] of words) {
		for (const text of (typeof value === "string"
			? [value]
			: [value.one, value.many]
		).filter(Boolean)) {
			let bare = text.replace(slot, "");
			for (const name of names) bare = bare.split(name).join("");
			if (figure.test(bare))
				warn(`a figure typed into the word ${key}: ${text}`);
		}
	}
};

export const checkShownWords = (words, used, { warn, apart = [] }) => {
	for (const [key] of words)
		if (!(used.has(key) || apart.includes(key)))
			warn(`a word never shown ${key}`);
};

export const listPageLabels = (
	html,
	{ used, warn, name = "", leftBehind = [] },
) => {
	const at = name ? `${name}: ` : "";
	const elementIds = new Set();
	const elements = [...listMarkupNodes(parseHtml(html))].filter(
		(node) => node.attributes,
	);

	for (const {
		attributes: { id },
	} of elements) {
		if (!id) continue;
		if (elementIds.has(id)) warn(`${at}duplicate id ${id}`);
		elementIds.add(id);
	}
	for (const { attributes } of elements) {
		const linkAddress = attributes.href;
		// The undrawn marker exempts a contents entry that has no rendered target.
		if (
			!linkAddress?.startsWith("#") ||
			linkAddress.length === 1 ||
			Object.hasOwn(attributes, "data-not-drawn")
		)
			continue;
		const id = linkAddress.slice(1);
		if (!elementIds.has(id)) warn(`${at}a link to no id ${id}`);
	}
	checkAriaReferences(elements, elementIds, { at, warn });

	const labels = new Set([...html.matchAll(label)].map((match) => match[1]));

	for (const key of labels)
		if (!used.has(key)) warn(`${at}a data-label that names no word ${key}`);
	checkDeliveryWarnings(html, leftBehind, { at, warn });

	return labels;
};
