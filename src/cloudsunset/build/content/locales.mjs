// The words of the interface, read by the family's reader (src/shared/build/words.mjs) from this app's locales/ and the
// shared locales folder; here, the page's front: a word escaped, "many" where a count other than 1 asks for it, its {slots} filled
// with markup given; every element that shows a word carries data-label="<key>", and where the word has slots,
// data-label-fill naming the source of each (docs/family/composition.md, Page Marks).
import {
	buildWordReader,
	resolveWordForm,
} from "../../../shared/build/words.mjs";
import { SOURCE_ROOT, localesFolder } from "../paths.mjs";
import { formatHtmlText } from "../../../shared/markup/escape.mjs";

const slot = /\{(\w+)\}/g;
// the slot a count fills
const COUNT = "count";
// the namespace of the months' short names, in the year's order
const monthKeys = [
	"jan",
	"feb",
	"mar",
	"apr",
	"may",
	"jun",
	"jul",
	"aug",
	"sep",
	"oct",
	"nov",
	"dec",
];

const {
	aboutWords,
	used: usedWordKeys,
	findWord,
	renderSlotSourceAttribute,
	ownWords: readOwnWords,
} = buildWordReader(localesFolder, SOURCE_ROOT);

function writeUsedWordKey(key) {
	usedWordKeys.add(key);
}

// a word as the locales hold it, unescaped and unfilled: what the page's script is handed to fill
function readRawWord(key, which = "one") {
	const found = findWord(key);
	if (found === undefined) throw new Error("no word " + key);
	writeUsedWordKey(key);
	return resolveWordForm(found, undefined, which);
}

// the word of a key, escaped: "many" where a count other than 1 asks for it; {slots} filled with markup, {count} with
// the count
function renderWord(key, count, fill = {}) {
	const found = findWord(key);
	if (found === undefined) throw new Error("no word " + key);
	writeUsedWordKey(key);
	const slots =
		count !== undefined && !(COUNT in fill)
			? { ...fill, [COUNT]: String(count) }
			: fill;
	return formatHtmlText(resolveWordForm(found, count)).replace(
		slot,
		(_match, name) => {
			if (!Object.hasOwn(slots, name))
				throw new Error(`the word ${key} has no value for {${name}}`);
			return String(slots[name]);
		},
	);
}
// an element that shows one word, naming its key and the sources of its slots
function renderLabelledWord(
	key,
	{ tag = "span", attrs: attributes = "", count, fill = {}, sources = {} } = {},
) {
	const all = count === undefined ? sources : { ...sources, [COUNT]: count };

	return `<${tag} data-label="${key}"${renderSlotSourceAttribute(all)}${attributes}>${renderWord(key, count, fill)}</${tag}>`;
}

// the months' short names, in the year's order
function readMonthNames() {
	return monthKeys.map((key) => readRawWord(`month.${key}`));
}

export {
	aboutWords,
	writeUsedWordKey,
	renderLabelledWord,
	readMonthNames,
	readOwnWords,
	readRawWord,
	usedWordKeys,
	renderWord,
};
