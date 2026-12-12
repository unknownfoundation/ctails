// The words of the interface, read by the family's reader (scripts/build/words.mjs) from this app's locales/ and the
// shared locales folder; here, the page's front: a word escaped, "many" where a count other than 1 asks for it, its {slots} filled
// with markup given; every element that shows a word carries data-label="<key>", and where the word has slots,
// data-label-fill naming the source of each (docs/family/composition.md, Page Marks).
import { wordsOf, form } from "../../../scripts/build/words.mjs";
import { SOURCE_ROOT, LOCALES_FOLDER } from "./paths.mjs";
import { E } from "../../shared/lib/escape.mjs";

const SLOT = /\{(\w+)\}/g;
// the slot a count fills
const COUNT = "count";
// the namespace of the months' short names, in the year's order
const MONTH_KEYS = [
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
	ABOUT: ABOUT_WORDS,
	used: usedWordKeys,
	find,
	ownWords: readOwnWords,
} = wordsOf(LOCALES_FOLDER, SOURCE_ROOT);

function markWordUsed(key) {
	usedWordKeys.add(key);
}

// a word as the locales hold it, unescaped and unfilled: what the page's script is handed to fill
function readRawWord(key, which = "one") {
	const found = find(key);
	if (found === undefined) throw new Error("no word " + key);
	markWordUsed(key);
	return form(found, undefined, which);
}

// the word of a key, escaped: "many" where a count other than 1 asks for it; {slots} filled with markup, {count} with
// the count
function renderWord(key, count, fill = {}) {
	const found = find(key);
	if (found === undefined) throw new Error("no word " + key);
	markWordUsed(key);
	const slots =
		count !== undefined && !(COUNT in fill)
			? { ...fill, [COUNT]: String(count) }
			: fill;
	return E(form(found, count)).replace(SLOT, (_, name) => {
		if (!Object.hasOwn(slots, name))
			throw new Error(`the word ${key} has no value for {${name}}`);
		return String(slots[name]);
	});
}

// the attribute that names the source of each slot of a word: { slot: { field | label | supplement: ref } }, the count
// a bare number
function fillMark(sources, count) {
	const all = count === undefined ? sources : { ...sources, [COUNT]: count };
	return Object.keys(all).length
		? ` data-label-fill="${E(JSON.stringify(all))}"`
		: "";
}

// an element that shows one word, naming its key and the sources of its slots
function renderLabelledWord(
	key,
	{ tag = "span", attrs = "", count, fill = {}, sources = {} } = {},
) {
	return `<${tag} data-label="${key}"${fillMark(sources, count)}${attrs}>${renderWord(key, count, fill)}</${tag}>`;
}

// the months' short names, in the year's order
function readMonthNames() {
	return MONTH_KEYS.map((key) => readRawWord(`month.${key}`));
}

export {
	ABOUT_WORDS,
	markWordUsed,
	renderLabelledWord,
	readMonthNames,
	readOwnWords,
	readRawWord,
	usedWordKeys,
	renderWord,
};
