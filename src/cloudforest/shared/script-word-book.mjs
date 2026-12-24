// The live page and its deferred parts contribute forms to one word book.
import {
	formatWordSlots,
	resolveWordForm,
} from "../../shared/words/format-word.mjs";

const capturedWordSlotPattern = /(\{\w+\})/;

const wordSlotPattern = /^\{\w+\}$/;

let words;

export const applyScriptWords = (scriptWords) => {
	words = scriptWords;
};

export const applyTableWords = (tableWords) => {
	Object.assign(words, tableWords);
};

export const applyPageWord = (key, form, text) => {
	const entry = words[key] || {};
	words[key] = entry;
	if (entry[form] === undefined) entry[form] = text.trim();
};

export const hasWord = (key) => {
	return words[key]?.one !== undefined;
};

export const formatWord = (key, values, count) => {
	const wordEntry = words[key];
	if (wordEntry?.one === undefined)
		throw new Error(`Missing Forest locale key ${key}`);
	return formatWordSlots(resolveWordForm(wordEntry, count), values ?? {});
};

// Keep slot values (including DOM nodes and names containing braces) separate from the translation.
export const formatWordParts = (key, slots, count) => {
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
};

export const formatGameName = (gameId) => {
	return formatWord(`game.${gameId}`);
};
