// ---------- words: every word this script writes is in the page, a template of #words as locales/ holds it ----------
import { pageDocument, $$ } from "../board-page.mjs";
import { DATA_LABEL } from "../consts/table-markup.mjs";

let WORDS;

export function mergeTableWords(words) {
	Object.assign(WORDS, words);
}
export function readWord(el) {
	const k = el.dataset.label,
		f = el.dataset.form || "one",
		w = WORDS[k] || {};
	WORDS[k] = w;
	if (w[f] === undefined) w[f] = el.textContent.trim();
}
export function knowsWord(key) {
	return WORDS[key]?.one !== undefined;
}
export function word(key, vars, count) {
	const w = WORDS[key];
	if (w?.one === undefined) throw new Error("Missing Forest locale key " + key);
	const t =
		count !== undefined && Number(count) !== 1 ? (w.many ?? w.one) : w.one;
	return t.replace(/\{(\w+)\}/g, (m, k) =>
		vars && vars[k] !== undefined ? vars[k] : m,
	);
}
// Keep slot values (including DOM nodes and names containing braces) separate from the translation.
export function wordParts(key, slots, count) {
	return word(key, undefined, count)
		.split(/(\{\w+\})/)
		.filter(Boolean)
		.flatMap((part) => {
			if (!/^\{\w+\}$/.test(part)) return part;
			const slot = part.slice(1, -1);
			if (!Object.hasOwn(slots, slot))
				throw new Error("Missing slot " + slot + " in " + key);
			return slots[slot];
		});
}
export function gameName(g) {
	return word("game." + g);
}
let say;
export function tell(text) {
	if (say) {
		say.textContent = "";
		say.textContent = text;
	}
}

export function setSpokenWordField(element) {
	say = element;
}

export function initializeScriptWords() {
	WORDS = JSON.parse(pageDocument.getElementById("words").textContent);
	$$(DATA_LABEL).forEach(readWord);
}
