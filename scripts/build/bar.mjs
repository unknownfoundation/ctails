// The family's bar, the one way between the four products, its template (the family’s views/navigation/site-bar.html)
// read as it stands: its comments dropped, its words filled from the shared locales by the keys it marks, each
// relative href and src (written from the shared folder of the built root) rewritten for the page, and the item of the
// product the page belongs to (the page's first folder) marked current, on its home and on every page under it. Dressed
// by data-product alone. A site the texts check holds passes the words its page
// shows, and each word the bar shows then names its key: an element of one word carries data-label="<key>"; a name
// given in two parts is marked whole on the element that holds both; two words in one element stand as two marked spans.
// `page` the page's folder under the built root (cloudsoup/storage/amazon-s3, cloudballoon). `banner`: the page's own masthead
// stands inside its main, so the bar, in a header of its own, is the page's banner for a screen reader.
import { openSourceFiles } from "../repository/source-files.mjs";
import { join, posix } from "node:path";
import { E } from "../../src/shared/lib/escape.mjs";
import { CROSS_PRODUCT_ROOT } from "./places.mjs";
import { warn } from "./problems.mjs";
import { crossProductWord } from "./words.mjs";

const TEMPLATE = join(CROSS_PRODUCT_ROOT, "views/navigation/site-bar.html");
const CROSS_PRODUCT_OUTPUT = "shared";
const PAGE_FILE = /\.html$/;
// a path's first folder under the built root: its product's
const productOf = (path) => path.split("/")[0];
const COMMENT = /<!--[\s\S]*?-->\s*/g;
const ADDRESS = /(href|src)="([^"]+)"/g;
// an address outside or an anchor stays as it is
const KEPT = /^(?:[a-z]+:|#)/i;
// an element whose whole text is words, marked by their keys; the space around the text stays as the template has it
const WORD =
	/(<([a-z]+)\b[^>]*?) data-word="([^"]+)"([^>]*>)(\s*)([^<]*?)(\s*)(<\/\2>)/g;
const ARIA = / aria-label="[^"]*" data-word-aria="([^"]+)"/g;
const PART = /^(.+):(first|rest)$/;
// the element that holds a name's first part: it carries the whole name's key
const HOLDS_PARTS =
	/(<[a-z]+\b[^>]*?)(>\s*<[a-z]+\b[^>]*\bdata-word="([^"\s:]+):first")/g;
const SPACE = " ";

// the words a mark names: keys with a space between, each whole or a name's first word or the rest of it
function wordsOf(mark) {
	return mark
		.split(SPACE)
		.map((key) => {
			const [, whole, part] = PART.exec(key) || [undefined, key];
			const w = crossProductWord(whole);
			if (w === undefined) {
				warn(
					`the bar names the word "${whole}", which the family's locales do not hold`,
				);
				return "";
			}
			if (!part) return w;
			const at = w.indexOf(SPACE);
			return part === "first" ? w.slice(0, at) : w.slice(at + 1);
		})
		.join(SPACE);
}

// an element's words: unmarked, or, where `used` is given, marked by their keys (each key added to `used`): one word by
// its key on the element, a part of a name unmarked (its holder carries the name), two words as two marked spans
function wordsIn({ open, mark, close, before, used }) {
	const keys = mark.split(SPACE);
	if (!used || keys.some((key) => PART.test(key)))
		return `${open}${close}${before}${E(wordsOf(mark))}`;
	for (const key of keys) used.add(key);
	if (keys.length === 1)
		return `${open} data-label="${E(mark)}"${close}${before}${E(wordsOf(mark))}`;
	return `${open}${close}${before}${keys.map((key) => `<span data-label="${E(key)}">${E(wordsOf(key))}</span>`).join(SPACE)}`;
}

// `used`: the site's set of the words its page shows; given, the bar marks its words for the texts check and adds
// their keys to it, so the build's check of the page's labels knows them
function bar(page, { banner = false, used = null } = {}) {
	let current = 0;
	const holders = (all, open, rest, key) => {
		if (!used) return all;
		used.add(key);
		return `${open} data-label="${E(key)}"${rest}`;
	};
	const out = openSourceFiles()
		.read(TEMPLATE, "utf8")
		.replace(COMMENT, "")
		.replace(HOLDS_PARTS, holders)
		.replace(ARIA, (_all, mark) => ` aria-label="${E(wordsOf(mark))}"`)
		.replace(
			/ data-word-href="([^"]+)"/g,
			(_all, key) => ` href="${E(wordsOf(key))}"`,
		)
		.replace(WORD, (_all, open, _tag, mark, close, space, text, after, end) => {
			// The template can leave a gap after a word split across spans.
			const before = text ? space : "";
			return `${wordsIn({ open, mark, close, before, used })}${text ? after : space}${end}`;
		})
		.replace(ADDRESS, (all, attr, url) => {
			if (KEPT.test(url)) return all;
			const target = posix.join(CROSS_PRODUCT_OUTPUT, url);
			const rel = posix.relative(page, target);
			if (
				attr === "href" &&
				PAGE_FILE.test(target) &&
				productOf(target) === productOf(page)
			) {
				current++;
				return `href="${rel}" aria-current="page"`;
			}
			if (attr === "href" && PAGE_FILE.test(target)) {
				const label = wordsOf(
					"masthead.cloud bar.products." + productOf(target),
				);
				return `href="${rel}" aria-label="${E(label)}"`;
			}
			return `${attr}="${rel}"`;
		});
	if (current !== 1) warn("the bar names this page " + current + " times");
	return banner ? `<header>\n${out.trim()}\n</header>` : out.trim();
}

export { bar };
