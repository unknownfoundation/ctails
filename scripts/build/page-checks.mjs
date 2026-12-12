// The checks every site's build runs on what it writes: no figure typed by hand into a word, and on each page no id
// twice, no link or aria reference to an id the page lacks, no data-label that names no word, nothing left behind,
// and every link to another host in a new tab. A site's build imports them and passes its own words, the words its
// page used, and its warn; each problem is one warn, so the build's count and exit code hold it.
import { parse, walk } from "../check/html.mjs";

const SLOT = /\{\w+\}/g;
const FIGURE = /\d/;
const ARIA_IDS = ["aria-describedby", "aria-labelledby", "aria-controls"];
const LABEL = / data-label(?:-aria)?="([^"]+)"/g;
const LINK_OUT = /<a [^>]*href="https?:[^"]*"[^>]*>/g;
const SHOWN = 80; // the characters of a faulty link a problem quotes

// no year, date or count typed by hand into a word: a figure only in a {slot} the data fills, or inside a name the
// site's config allows one in
export function figuresInWords(words, names, warn) {
	for (const [key, value] of words) {
		for (const text of (typeof value === "string"
			? [value]
			: [value.one, value.many]
		).filter(Boolean)) {
			let bare = text.replace(SLOT, "");
			for (const name of names) bare = bare.split(name).join("");
			if (FIGURE.test(bare))
				warn(`a figure typed into the word ${key}: ${text}`);
		}
	}
}

// every word of the site's own is shown, on the page or by its script; `apart` names those a set shows one of
export function wordsShown(words, used, warn, apart = []) {
	for (const [key] of words)
		if (!used.has(key) && !apart.includes(key))
			warn("a word never shown " + key);
}

// one written page; `name` begins each problem where a site writes more than one page. Returns the word keys the
// page's data-labels name.
export function checkPage(html, { used, warn, name = "", leftBehind = [] }) {
	const at = name ? `${name}: ` : "";
	const seen = new Set();
	const elements = [...walk(parse(html))].filter((node) => node.attributes);
	for (const {
		attributes: { id },
	} of elements) {
		if (!id) continue;
		if (seen.has(id)) warn(`${at}duplicate id ${id}`);
		seen.add(id);
	}
	for (const { attributes } of elements) {
		const href = attributes?.href;
		// The undrawn marker exempts a contents entry that has no rendered target.
		if (
			!href?.startsWith("#") ||
			href.length === 1 ||
			Object.hasOwn(attributes, "data-not-drawn")
		)
			continue;
		const id = href.slice(1);
		if (!seen.has(id)) warn(`${at}a link to no id ${id}`);
	}
	for (const { attributes } of elements)
		for (const attribute of ARIA_IDS) {
			for (const id of (attributes[attribute] ?? "")
				.split(/\s+/)
				.filter(Boolean)) {
				if (!seen.has(id)) warn(`${at}an aria reference to no id ${id}`);
			}
		}
	const labels = new Set([...html.matchAll(LABEL)].map((m) => m[1]));
	for (const key of labels)
		if (!used.has(key)) warn(`${at}a data-label that names no word ${key}`);
	for (const left of leftBehind)
		if (html.includes(left)) warn(`${at}left behind: ${left}`);
	for (const [a] of html.matchAll(LINK_OUT))
		if (
			!a.includes('target="_blank"') ||
			!/\brel="(?:[^"]*\s)?noopener(?:\s[^"]*)?"/.test(a)
		)
			warn(`${at}a link out without a new tab: ${a.slice(0, SHOWN)}`);
	return labels;
}
