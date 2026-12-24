// Read the page’s word templates so live text and rendered text use the same wording.

import { DATA_LABEL, SCRIPT_WORDS_ID } from "../consts/page-markup.mjs";
import {
	applyPageWord,
	applyScriptWords,
} from "../shared/script-word-book.mjs";
import { pageDocument, selectElements } from "./board-page.mjs";

let say;

export const writePageWord = (element) => {
	const key = element.dataset.label,
		form = element.dataset.form || "one";
	applyPageWord(key, form, element.textContent);
};

export const writeSpokenWord = (text) => {
	if (say) {
		say.textContent = "";
		say.textContent = text;
	}
};

export const bindSpokenWordField = (element) => {
	say = element;
};

export const writeScriptWordsFromPage = () => {
	applyScriptWords(
		JSON.parse(pageDocument.getElementById(SCRIPT_WORDS_ID).textContent),
	);
	selectElements(DATA_LABEL).forEach(writePageWord);
};
