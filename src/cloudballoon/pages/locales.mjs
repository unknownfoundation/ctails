// The words of the interface, read by the family's reader (src/shared/build/words.mjs) from this app's locales/ and the
// shared locales folder; here, the page's front: `many` where vars.n is given and is not 1, the {slots} filled from vars, and a
// [needs copy: …] inside a word drawn as a gap.
import { join } from "node:path";
import { buildWordReader, resolveWordForm } from "../../shared/build/words.mjs";
import { SOURCE_ROOT, siteSourceFolder } from "./paths.mjs";
import { formatHtmlText } from "../../shared/markup/escape.mjs";
import { catalogueLabels } from "./read-catalogue.mjs";

const slot = /\{(\w+)\}/g;
const gapMark = /\[[^[\]]+: [^[\]]+\]/g;

const {
	aboutWords,
	used,
	findWord: findLocaleWord,
	ownWords,
} = buildWordReader(join(siteSourceFolder, "locales"), SOURCE_ROOT);
const pageKeys = { "next-question": "question.next" };
const supplied = new Map();
for (const label of catalogueLabels) {
	if (!Object.hasOwn(pageKeys, label.key))
		throw new Error("Unmapped Balloon label " + label.key);
	const key = pageKeys[label.key];
	if (supplied.has(key))
		throw new Error("Duplicate Balloon label " + label.key);
	supplied.set(key, {
		field: label.field,
		word:
			label.text_for_one === null
				? label.text
				: { one: label.text_for_one, many: label.text },
	});
}
const findWord = (key) => supplied.get(key)?.word ?? findLocaleWord(key);

function formatWord(key, values = {}) {
	const word = findWord(key);
	if (word === undefined) throw new Error("Missing quiz word " + key);
	used.add(key);
	return resolveWordForm(word, values.n).replace(slot, (match, slotKey) =>
		slotKey in values ? values[slotKey] : match,
	);
}

const renderGappedText = (value) =>
	formatHtmlText(value).replace(gapMark, '<span class="gap">$&</span>');

// Escaping precedes gap markup so translated text cannot introduce elements of its own.
function renderWord(key, values) {
	return renderGappedText(formatWord(key, values));
}
function renderLabelledWord(key, values = {}, tag = "span", attributes = "") {
	if (supplied.has(key)) {
		const { field, word } = supplied.get(key);
		const single =
			typeof word !== "string" &&
			(values.n === undefined || Number(values.n) === 1);
		return `<${tag}${attributes} data-field="${formatHtmlText(field)}.${single ? "text_for_one" : "text"}">${renderWord(key, values)}</${tag}>`;
	}
	return `<${tag}${attributes} data-label="${key}">${renderWord(key, values)}</${tag}>`;
}

const buildScriptWords = (keys) =>
	Object.fromEntries(
		keys.map((key) => {
			formatWord(key);
			return [key, findWord(key)];
		}),
	);

function renderCountedWord(key, count, className = "") {
	const attributes =
		(className ? ' class="' + className + '"' : "") +
		' data-label-fill="' +
		formatHtmlText(JSON.stringify({ count })) +
		'"';
	return renderLabelledWord(key, { count }, "span", attributes);
}

export {
	renderCountedWord,
	renderWord,
	renderLabelledWord,
	formatWord,
	renderGappedText,
	buildScriptWords,
	aboutWords,
	ownWords,
	used,
};
