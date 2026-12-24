// Read the page words and supply their requested forms and slots.
import { formatWordWithSlots } from "../../shared/words/format-word.mjs";

let words;

export let rules;

export const formatWord = (key, values = {}) => {
	const entry = words[key];
	if (entry === undefined) throw new Error(`Missing quiz word ${key}`);
	return formatWordWithSlots(entry, values);
};

export const writeWord = (element, key, values) => {
	element.textContent = formatWord(key, values);
	element.dataset.label = key;
};

export const writeQuizWords = (scriptWords, quizRules) => {
	words = scriptWords;
	rules = quizRules;
};
