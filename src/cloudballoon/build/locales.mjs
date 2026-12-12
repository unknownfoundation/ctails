// The words of the interface, read by the family's reader (scripts/build/words.mjs) from this app's locales/ and the
// shared locales folder; here, the page's front: `many` where vars.n is given and is not 1, the {slots} filled from vars, and a
// [needs copy: …] inside a word drawn as a gap.
import { join } from "node:path";
import { wordsOf, form } from "../../../scripts/build/words.mjs";
import { SOURCE_ROOT, SITE_SOURCE_FOLDER } from "./paths.mjs";
import { escapeHtml as E } from "../../shared/lib/escape.mjs";
import { CATALOGUE_LABELS } from "./read-catalogue.mjs";

const SLOT = /\{(\w+)\}/g;
const GAP_MARK = /\[[^[\]]+: [^[\]]+\]/g;

const {
	ABOUT,
	used,
	find: localeWord,
	ownWords,
} = wordsOf(join(SITE_SOURCE_FOLDER, "locales"), SOURCE_ROOT);
const PAGE_KEYS = { "next-question": "question.next" };
const supplied = new Map();
for (const label of CATALOGUE_LABELS) {
	if (!Object.hasOwn(PAGE_KEYS, label.key))
		throw new Error("Unmapped Balloon label " + label.key);
	const key = PAGE_KEYS[label.key];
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
const find = (key) => supplied.get(key)?.word ?? localeWord(key);

function say(key, vars = {}) {
	const w = find(key);
	if (w === undefined) throw new Error("Missing quiz word " + key);
	used.add(key);
	return form(w, vars.n).replace(SLOT, (m, k) => (k in vars ? vars[k] : m));
}

const gapped = (s) => E(s).replace(GAP_MARK, '<span class="gap">$&</span>');

// Escaping precedes gap markup so translated text cannot introduce elements of its own.
function T(key, vars) {
	return gapped(say(key, vars));
}
function L(key, vars = {}, tag = "span", attrs = "") {
	if (supplied.has(key)) {
		const { field, word } = supplied.get(key);
		const single =
			typeof word !== "string" &&
			(vars.n === undefined || Number(vars.n) === 1);
		return `<${tag}${attrs} data-field="${E(field)}.${single ? "text_for_one" : "text"}">${T(key, vars)}</${tag}>`;
	}
	return `<${tag}${attrs} data-label="${key}">${T(key, vars)}</${tag}>`;
}

const scriptWords = (keys) =>
	Object.fromEntries(
		keys.map((k) => {
			say(k);
			return [k, find(k)];
		}),
	);

function counted(key, count, cls = "") {
	const attrs =
		(cls ? ' class="' + cls + '"' : "") +
		' data-label-fill="' +
		E(JSON.stringify({ count })) +
		'"';
	return L(key, { count }, "span", attrs);
}

export { counted, T, L, say, gapped, scriptWords, ABOUT, ownWords, used };
