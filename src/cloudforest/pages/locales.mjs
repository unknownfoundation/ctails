// The words of the interface, read by the family's reader (src/shared/build/words.mjs) from this app's locales/ and the
// shared locales folder; here, the pages' front: a word escaped, its {slots} filled from vars, which may hold markup, and a slot
// given no value left as it is (the script fills it).
import { join } from "node:path";
import { buildWordReader, resolveWordForm } from "../../shared/build/words.mjs";
import { SOURCE_ROOT, APP } from "./paths.mjs";
import { formatHtmlText } from "../../shared/markup/escape.mjs";

const SLOT = /\{(\w+)\}/g;

let ABOUT, used, findWord, ownWords, ruleSheetWords;

export function initializePageLocales() {
	if (findWord) return;
	const { OWN, ...words } = buildWordReader(join(APP, "locales"), SOURCE_ROOT);
	({ ABOUT, used, findWord, ownWords } = words);
	ruleSheetWords = OWN.rules.sheet;
}

// Raw locale text for the engine or for escaping at the HTML boundary.
function siteWord(key, n, which) {
	const w = findWord(key);
	if (w === undefined) throw new Error("Missing Forest locale key " + key);
	used.add(key);
	return resolveWordForm(w, n, which);
}

function T(key, vars, n, which) {
	return formatHtmlText(siteWord(key, n, which)).replace(SLOT, (m, k) =>
		vars && k in vars ? String(vars[k]) : m,
	);
}

function renderCountMark(key, count) {
	used.add(key);
	return `data-label="${key}" data-label-fill='{"count":${count}}'`;
}
function renderCountWord(key, count) {
	return `<span ${renderCountMark(key, count)}>${T(key, { count }, count)}</span>`;
}

// Sources of values inserted into a translated sentence, quoted as one HTML attribute.
export function fillMark(values) {
	return 'data-label-fill="' + formatHtmlText(JSON.stringify(values)) + '"';
}
export function wordSpan(key, values, sources, count) {
	const fill = sources ? ` ${fillMark(sources)}` : "";
	return `<span data-label="${key}"${fill}>${T(key, values, count)}</span>`;
}
export function buildRuleQuantity(value, unit) {
	const key = "rules.quantity." + unit;
	return {
		value: T(key, { count: value }, value),
		source: { label: key, fill: { count: value } },
	};
}
export function renderFigureMark(value, signed = false) {
	const { label, fill } = figureSource(value, signed);
	return `data-label="${label}" ${fillMark(fill)}`;
}

export function markWordUsed(key) {
	used.add(key);
}

function figureSource(value, signed = false) {
	const sign =
		value < 0
			? "review.sign.loss"
			: signed && value > 0
				? "review.sign.gain"
				: "review.sign.none";
	used.add(sign);
	used.add("review.figure");
	return {
		label: "review.figure",
		fill: { sign: { label: sign }, count: Math.abs(value) },
	};
}

export {
	T,
	renderCountMark,
	renderCountWord,
	ABOUT,
	findWord,
	ownWords,
	ruleSheetWords,
	siteWord,
	used,
};
