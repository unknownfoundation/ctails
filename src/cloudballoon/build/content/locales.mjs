// The page's marked words retain their locale keys and fills for later presentation.

import { join } from "node:path";
import { buildWordReader } from "../../../shared/build/words.mjs";
import { formatHtmlText } from "../../../shared/markup/escape.mjs";
import {
	formatWordWithSlots,
	resolveWordForm,
} from "../../../shared/words/format-word.mjs";
import { SOURCE_ROOT, siteSourceFolder } from "../paths.mjs";
import { catalogueLabels, leftOutReport } from "./read-quiz-data.mjs";

const gapMark = /\[[^[\]]+: [^[\]]+\]/g;

const {
	aboutWords,
	used,
	findWord: findLocaleWord,
	ownWords,
	renderSlotSourceAttribute,
} = buildWordReader(join(siteSourceFolder, "locales"), SOURCE_ROOT);

const pageKeys = { "next-question": "question.next" };

const supplied = new Map();

const findWord = (key) => supplied.get(key)?.word ?? findLocaleWord(key);

const formatWord = (key, values = {}) => {
	const word = findWord(key);
	if (word === undefined) throw new Error(`Missing quiz word ${key}`);
	used.add(key);
	return formatWordWithSlots(word, values);
};

const renderGappedText = (value) =>
	formatHtmlText(value).replace(gapMark, '<span class="gap">$&</span>');

// Escaping precedes gap markup so translated text cannot introduce elements of its own.
const renderWord = (key, values) => {
	return renderGappedText(formatWord(key, values));
};

const renderLabelledWord = (
	key,
	values = {},
	{ tag = "span", attributes = "" } = {},
) => {
	if (supplied.has(key)) {
		const { field, word } = supplied.get(key);
		const single =
			typeof word !== "string" && resolveWordForm(word, values.n) === word.one;
		return `<${tag}${attributes} data-field="${formatHtmlText(field)}.${single ? "text_for_one" : "text"}">${renderWord(key, values)}</${tag}>`;
	}
	return `<${tag}${attributes} data-label="${key}">${renderWord(key, values)}</${tag}>`;
};

const buildScriptWords = (keys) =>
	Object.fromEntries(
		keys.map((key) => {
			formatWord(key);
			return [key, findWord(key)];
		}),
	);

const renderCountedWord = (key, count, className) => {
	const attributes = ` class="${className}"${renderSlotSourceAttribute({ count })}`;
	return renderLabelledWord(key, { count }, { tag: "span", attributes });
};

for (const label of catalogueLabels) {
	if (!Object.hasOwn(pageKeys, label.key)) {
		leftOutReport.leftOut.push({
			file: "catalogue.json.labels.key",
			id: label.key,
			error: `Unmapped Balloon label ${label.key}`,
		});
		continue;
	}
	const key = pageKeys[label.key];
	if (supplied.has(key))
		throw new Error(`Duplicate Balloon label ${label.key}`);
	supplied.set(key, {
		field: label.field,
		word:
			label.text_for_one === null
				? label.text
				: { one: label.text_for_one, many: label.text },
	});
}

export {
	aboutWords,
	buildScriptWords,
	formatWord,
	ownWords,
	renderCountedWord,
	renderLabelledWord,
	renderSlotSourceAttribute,
	renderWord,
	used,
};
