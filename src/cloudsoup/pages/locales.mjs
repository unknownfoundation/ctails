// The words of the interface, read by the family's reader (src/shared/build/words.mjs) from this app's locales/ and the
// shared locales folder; here, the page's front: a word escaped, "many" where a count other than 1 asks for it, its {slots} filled
// with markup given; every element that shows a word carries data-label="<key>", and where the word has slots,
// data-label-fill naming the source of each (docs/family/composition.md, Page Marks).
import { join } from "node:path";
import { buildWordReader, resolveWordForm } from "../../shared/build/words.mjs";
import { SOURCE_ROOT, SITE_SOURCE_FOLDER } from "./paths.mjs";
import { formatHtmlText } from "../../shared/markup/escape.mjs";

const SLOT = /\{(\w+)\}/g;
const COUNT = "count";

const {
	ABOUT: ABOUT_WORDS,
	used: usedWordKeys,
	findWord,
	renderSlotSourceAttribute,
	ownWords: readOwnWords,
} = buildWordReader(join(SITE_SOURCE_FOLDER, "locales"), SOURCE_ROOT);

// A missing interface word stops the build before a reader can see its untranslated key.
function readRawWord(key, count) {
	const found = findWord(key);
	if (found === undefined) throw new Error("no word " + key);
	usedWordKeys.add(key);
	return resolveWordForm(found, count);
}

function renderWord(key, { count, fill = {} } = {}) {
	const slots =
		count === undefined || COUNT in fill
			? fill
			: { ...fill, [COUNT]: String(count) };
	return formatHtmlText(readRawWord(key, count)).replace(
		SLOT,
		(matchedSlot, name) => (name in slots ? String(slots[name]) : matchedSlot),
	);
}
function renderLabelledWord(
	key,
	{ tag = "span", attrs: attributes = "", count, fill = {}, sources = {} } = {},
) {
	const all =
		count === undefined || COUNT in sources
			? sources
			: { ...sources, [COUNT]: count };

	return `<${tag} data-label="${key}"${renderSlotSourceAttribute(all)}${attributes}>${renderWord(key, { count, fill })}</${tag}>`;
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
