// The words of the interface, read by the family's reader (src/shared/build/words.mjs) from this app's locales/ and the
// shared locales folder; here, the pages' front: a word escaped, its {slots} filled from vars, which may hold markup, and a slot
// given no value left as it is (the script fills it).
import { join } from "node:path";
import { buildWordReader } from "../../../shared/build/words.mjs";
import {
	resolveWordForm,
	formatWordSlots,
} from "../../../shared/words/format-word.mjs";
import { formatHtmlText } from "../../../shared/markup/escape.mjs";
import { REPOSITORY_ROOT, siteSourceFolder } from "../paths.mjs";

export const wordSlotPattern = /\{(\w+)\}/g;

let aboutWords, used, findWord, ownWords, owlLocale, renderSlotSourceAttribute;

export let owlBoardLines, owlVariants;

const buildOwlVariants = (record, minimum, prefix = "") => {
	return Object.fromEntries(
		Object.entries(record).flatMap(([key, value]) => {
			const path = prefix + key;
			if (!Array.isArray(value))
				return Object.entries(buildOwlVariants(value, minimum, `${path}.`));
			if (
				value.length < minimum ||
				new Set(value).size !== value.length ||
				value.some((line) => typeof line !== "string" || !line.trim())
			)
				throw new Error(`locales/owl.mjs: ${path}`);
			return [[path, Object.freeze(value)]];
		}),
	);
};

// Raw locale text for the engine or for escaping at the HTML boundary.
const readSiteWord = (key, count) => {
	const wordEntry = findWord(key);
	if (wordEntry === undefined)
		throw new Error(`Missing Forest locale key ${key}`);
	used.add(key);
	return resolveWordForm(wordEntry, count);
};

const renderWord = (key, values, { count } = {}) => {
	return formatWordSlots(
		formatHtmlText(readSiteWord(key, count)),
		values ?? {},
	);
};

const renderCountMark = (key, count) => {
	used.add(key);
	return `data-label="${key}"${renderSlotSourceAttribute({ count })}`;
};

const renderCountWord = (key, count) => {
	return `<span ${renderCountMark(key, count)}>${renderWord(key, { count }, { count })}</span>`;
};

const buildFigureSource = (value) => {
	const sign = value < 0 ? "review.sign.loss" : "review.sign.none";
	used.add(sign);
	used.add("review.figure");
	return {
		label: "review.figure",
		fill: { sign: { label: sign }, count: Math.abs(value) },
	};
};

export const readPageLocales = () => {
	if (findWord) return;
	const { productWords: ownWordNames, ...words } = buildWordReader(
		join(siteSourceFolder, "locales"),
		REPOSITORY_ROOT,
	);
	({ aboutWords, used, findWord, ownWords, renderSlotSourceAttribute } = words);
	owlLocale = ownWordNames.owl;
};

export const readOwlVariants = (minimum) => {
	readPageLocales();
	const {
		table: tableLines,
		pause: pauseLines,
		detail,
		receipt,
		...gameLines
	} = owlLocale;
	owlBoardLines = Object.freeze(
		buildOwlVariants({ table: tableLines, pause: pauseLines }, 1),
	);
	owlVariants = Object.freeze(buildOwlVariants(gameLines, minimum));
};

// Sources of values inserted into a translated sentence, quoted as one HTML attribute.
export const renderFillMark = (values) => {
	return renderSlotSourceAttribute(values).trimStart();
};

export const renderWordSpan = (key, values, { sources } = {}) => {
	const fill = sources ? ` ${renderFillMark(sources)}` : "";
	return `<span data-label="${key}"${fill}>${renderWord(key, values)}</span>`;
};

export const buildRuleQuantity = (value, unit) => {
	const key = `rules.quantity.${unit}`;
	return {
		value: renderWord(key, { count: value }, { count: value }),
		source: { label: key, fill: { count: value } },
	};
};

export const renderFigureMark = (value) => {
	const { label, fill } = buildFigureSource(value);
	return `data-label="${label}" ${renderFillMark(fill)}`;
};

export const applyUsedWord = (key) => {
	used.add(key);
};

export {
	aboutWords,
	findWord,
	ownWords,
	readSiteWord,
	renderCountMark,
	renderCountWord,
	renderWord,
	used,
};
