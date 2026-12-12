// The words of the interface, read by the family's reader (scripts/build/words.mjs) from this app's locales/ and the
// shared locales folder; here, the page's front: a word escaped, "many" where a count other than 1 asks for it, its {slots} filled
// with markup given; every element that shows a word carries data-label="<key>", and where the word has slots,
// data-label-fill naming the source of each (docs/family/composition.md, Page Marks).
import { join } from "node:path";
import { wordsOf, form } from "../../../scripts/build/words.mjs";
import { SOURCE_ROOT, SITE_SOURCE_FOLDER } from "./paths.mjs";
import { escapeHtmlValue } from "../../shared/lib/escape.mjs";

const SLOT = /\{(\w+)\}/g;
const COUNT = "count";

const {
	ABOUT: ABOUT_WORDS,
	used: usedWordKeys,
	find,
	ownWords: readOwnWords,
} = wordsOf(join(SITE_SOURCE_FOLDER, "locales"), SOURCE_ROOT);

// A missing interface word stops the build before a reader can see its untranslated key.
function readRawWord(key, count) {
	const found = find(key);
	if (found === undefined) throw new Error("no word " + key);
	usedWordKeys.add(key);
	return form(found, count);
}

function renderWord(key, { count, fill = {} } = {}) {
	const slots =
		count === undefined || COUNT in fill
			? fill
			: { ...fill, [COUNT]: String(count) };
	return escapeHtmlValue(readRawWord(key, count)).replace(
		SLOT,
		(matchedSlot, name) => (name in slots ? String(slots[name]) : matchedSlot),
	);
}

// the attribute that names the source of each slot of a word: { slot: { field | label | supplement: ref } }, the count
// a bare number or its field
function renderSlotSourceAttribute(sources, count) {
	const all =
		count === undefined || COUNT in sources
			? sources
			: { ...sources, [COUNT]: count };
	return Object.keys(all).length
		? ` data-label-fill="${escapeHtmlValue(JSON.stringify(all))}"`
		: "";
}

function renderLabelledWord(
	key,
	{ tag = "span", attrs: attributes = "", count, fill = {}, sources = {} } = {},
) {
	return `<${tag} data-label="${key}"${renderSlotSourceAttribute(sources, count)}${attributes}>${renderWord(key, { count, fill })}</${tag}>`;
}

// Lists may contain marked-up fields or links. Keep their order and punctuation in the locale.
function formatWordList([first = "", ...rest]) {
	return rest.reduce(
		(list, memberMarkup) =>
			renderWord("format.list", {
				fill: {
					list,
					item: memberMarkup,
					comma: renderLabelledWord("format.comma"),
				},
			}),
		first,
	);
}
const formatWordPair = (first, second) =>
	renderWord("format.pair", {
		fill: {
			first,
			second,
			mark: renderLabelledWord("page.separator", { attrs: ' class="sep"' }),
		},
	});

export {
	renderWord,
	renderLabelledWord,
	formatWordList,
	formatWordPair,
	ABOUT_WORDS,
	readOwnWords,
	usedWordKeys,
	readRawWord,
};
