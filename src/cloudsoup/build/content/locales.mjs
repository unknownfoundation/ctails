// The words of the interface, read by the family's reader (src/shared/build/words.mjs) from this app's locales/ and the
// shared locales folder; here, the page's front: a word escaped, its {slots} filled
// with markup given; every element that shows a word carries data-label="<key>", and where the word has slots,
// data-label-fill naming the source of each.
import { join } from "node:path";
import { buildWordReader } from "../../../shared/build/words.mjs";
import {
	resolveWordForm,
	formatWordSlots,
} from "../../../shared/words/format-word.mjs";
import { formatHtmlText } from "../../../shared/markup/escape.mjs";
import { SOURCE_ROOT, siteSourceFolder } from "../paths.mjs";

let aboutWords, usedWordKeys, findWord, renderSlotSourceAttribute, readOwnWords;

// A missing interface word stops the build before a reader can see its untranslated key.
const readRawWord = (key) => {
	const found = findWord(key);
	if (found === undefined) throw new Error(`no word ${key}`);
	usedWordKeys.add(key);
	return resolveWordForm(found);
};

const renderWord = (key, { fill = {} } = {}) => {
	return formatWordSlots(formatHtmlText(readRawWord(key)), fill);
};

const renderLabelledWord = (
	key,
	{ tag = "span", attrs: attributes = "", fill = {}, sources = {} } = {},
) => {
	return `<${tag} data-label="${key}"${renderSlotSourceAttribute(sources)}${attributes}>${renderWord(key, { fill })}</${tag}>`;
};

// Lists may contain marked-up fields or links. Keep their order and punctuation in the locale.
const formatWordList = ([first, ...rest]) => {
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
};

const formatWordPair = (first, second) =>
	renderWord("format.pair", {
		fill: {
			first,
			second,
			mark: renderLabelledWord("page.separator", { attrs: ' class="sep"' }),
		},
	});

export const readPageLocales = () => {
	if (findWord) return;
	({
		aboutWords,
		used: usedWordKeys,
		findWord,
		renderSlotSourceAttribute,
		ownWords: readOwnWords,
	} = buildWordReader(join(siteSourceFolder, "locales"), SOURCE_ROOT));
};

export {
	aboutWords,
	findWord,
	formatWordList,
	formatWordPair,
	readOwnWords,
	readRawWord,
	renderLabelledWord,
	renderWord,
	usedWordKeys,
};
