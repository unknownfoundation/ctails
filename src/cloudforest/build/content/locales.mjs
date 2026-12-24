// The words of the interface, read by the family's reader (src/shared/build/words.mjs) from this app's locales/ and the
// shared locales folder; here, the pages' front: a word escaped, its {slots} filled from vars, which may hold markup, and a slot
// given no value left as it is (the script fills it).
import { join } from "node:path";
import {
	buildWordReader,
	resolveWordForm,
} from "../../../shared/build/words.mjs";
import { REPOSITORY_ROOT, siteSourceFolder } from "../paths.mjs";
import { formatHtmlText } from "../../../shared/markup/escape.mjs";

const slot = /\{(\w+)\}/g;

let aboutWords, used, findWord, ownWords, ruleSheetWords;

export function startPageLocales() {
	if (findWord) return;
	const { productWords: ownWordNames, ...words } = buildWordReader(
		join(siteSourceFolder, "locales"),
		REPOSITORY_ROOT,
	);
	({ aboutWords, used, findWord, ownWords } = words);
	ruleSheetWords = ownWordNames.rules.sheet;
}

// Raw locale text for the engine or for escaping at the HTML boundary.
function readSiteWord(key, count, which) {
	const wordEntry = findWord(key);
	if (wordEntry === undefined)
		throw new Error(`Missing Forest locale key ${key}`);
	used.add(key);
	return resolveWordForm(wordEntry, count, which);
}

function renderWord(key, values, { count, which } = {}) {
	return formatHtmlText(readSiteWord(key, count, which)).replace(
		slot,
		(match, slotKey) =>
			values && slotKey in values ? String(values[slotKey]) : match,
	);
}

function renderCountMark(key, count) {
	used.add(key);
	return `data-label="${key}" data-label-fill='{"count":${count}}'`;
}
function renderCountWord(key, count) {
	return `<span ${renderCountMark(key, count)}>${renderWord(key, { count }, { count })}</span>`;
}

// Sources of values inserted into a translated sentence, quoted as one HTML attribute.
export function renderFillMark(values) {
	return `data-label-fill="${formatHtmlText(JSON.stringify(values))}"`;
}
export function renderWordSpan(key, values, { sources, count } = {}) {
	const fill = sources ? ` ${renderFillMark(sources)}` : "";
	return `<span data-label="${key}"${fill}>${renderWord(key, values, { count })}</span>`;
}
export function buildRuleQuantity(value, unit) {
	const key = `rules.quantity.${unit}`;
	return {
		value: renderWord(key, { count: value }, { count: value }),
		source: { label: key, fill: { count: value } },
	};
}
export function renderFigureMark(value, signed = false) {
	const { label, fill } = buildFigureSource(value, signed);
	return `data-label="${label}" ${renderFillMark(fill)}`;
}

export function applyUsedWord(key) {
	used.add(key);
}

function buildFigureSource(value, signed = false) {
	let sign;
	if (value < 0) {
		sign = "review.sign.loss";
	} else {
		if (signed && value > 0) {
			sign = "review.sign.gain";
		} else {
			sign = "review.sign.none";
		}
	}
	used.add(sign);
	used.add("review.figure");
	return {
		label: "review.figure",
		fill: { sign: { label: sign }, count: Math.abs(value) },
	};
}

export {
	renderWord,
	renderCountMark,
	renderCountWord,
	aboutWords,
	findWord,
	ownWords,
	ruleSheetWords,
	readSiteWord,
	used,
};
