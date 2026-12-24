// Read the page’s word templates so live text and rendered text use the same wording.
import { pageDocument, selectElements } from "../board-page.mjs";
import { DATA_LABEL, SCRIPT_WORDS_ID } from "../consts/page-markup.mjs";

const capturedWordSlotPattern = /(\{\w+\})/;
const wordSlotPattern = /^\{\w+\}$/;

let words;

export function writeTableWords(tableWords) {
	Object.assign(words, tableWords);
}
export function writePageWord(element) {
	const key = element.dataset.label,
		form = element.dataset.form || "one",
		wordEntry = words[key] || {};
	words[key] = wordEntry;
	if (wordEntry[form] === undefined)
		wordEntry[form] = element.textContent.trim();
}
export function hasWord(key) {
	return words[key]?.one !== undefined;
}
export function formatWord(key, values, count) {
	const wordEntry = words[key];
	if (wordEntry?.one === undefined)
		throw new Error(`Missing Forest locale key ${key}`);
	const text =
		count !== undefined && Number(count) !== 1
			? (wordEntry.many ?? wordEntry.one)
			: wordEntry.one;
	return text.replace(/\{(\w+)\}/g, (match, slotKey) =>
		values && values[slotKey] !== undefined ? values[slotKey] : match,
	);
}
// Keep slot values (including DOM nodes and names containing braces) separate from the translation.
export function formatWordParts(key, slots, count) {
	return formatWord(key, undefined, count)
		.split(capturedWordSlotPattern)
		.filter(Boolean)
		.flatMap((part) => {
			if (!wordSlotPattern.test(part)) return part;
			const slot = part.slice(1, -1);
			if (!Object.hasOwn(slots, slot))
				throw new Error(`Missing slot ${slot} in ${key}`);
			return slots[slot];
		});
}
export function formatGameName(gameId) {
	return formatWord(`game.${gameId}`);
}
let say;
export function writeSpokenWord(text) {
	if (say) {
		say.textContent = "";
		say.textContent = text;
	}
}

export function bindSpokenWordField(element) {
	say = element;
}

export function startScriptWords() {
	words = JSON.parse(pageDocument.getElementById(SCRIPT_WORDS_ID).textContent);
	selectElements(DATA_LABEL).forEach(writePageWord);
}
