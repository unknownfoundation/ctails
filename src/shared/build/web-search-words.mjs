// Ship only the web search words each runtime can use.
import { buildSourceFileReader } from "./source-files.mjs";
import { join } from "node:path";
import { FAMILY_SOURCE_PATH } from "./places.mjs";
import {
	checkWebSearchRules,
	ENTRY_WITHOUT_END_DATE,
} from "./check-web-search-rules.mjs";
import { readSourceRecord } from "./source-record.mjs";

const SEARCH_WORDS = "locales/search.mjs";
let catalogue;
const readSearchCatalogue = () => {
	catalogue ??= readSourceRecord(
		buildSourceFileReader().read(
			join(FAMILY_SOURCE_PATH, SEARCH_WORDS),
			"utf8",
		),
	);
	return catalogue.webSearch;
};

export const requireWebSearchRules = () => {
	const { findings } = checkWebSearchRules(readSearchCatalogue());

	if (findings.length)
		throw new Error(
			`Invalid family Search the web catalogue: ${findings.join("\n")}`,
		);
};

const listWordKeys = (tree, prefix) => {
	return Object.entries(tree).flatMap(([key, value]) => {
		const path = `${prefix}.${key}`;

		return typeof value === "string" ? [path] : listWordKeys(value, path);
	});
};

const listQueryWords = (type, rules) => {
	const prefix = `search.webSearch.${type}`;
	const routeKeys = listWordKeys(rules, `${prefix}._rules`);
	const phrases = new Set(
		routeKeys.map((key) =>
			key
				.slice(prefix.length + "._rules.".length)
				.split(".")
				.reduce((value, part) => value[part], rules),
		),
	);

	phrases.delete("omitLink");

	return [
		`${prefix}.template`,
		...routeKeys,
		...Array.from(phrases, (phrase) => `${prefix}.phrases.${phrase}`),
	];
};

export const listWebSearchAnswerWords = (mode) => {
	const { _rules: rules } = readSearchCatalogue().answer;

	return [
		"search.webSearch.label",
		"search.webSearch.questionName",
		"common.newTab",
		"search.webSearch.answer.picked",
		...listQueryWords("answer", mode ? { [mode]: rules[mode] } : rules),
	];
};

export const listWebSearchDatedEntryWords = () => {
	const { _rules: rules } = readSearchCatalogue().entry;
	const dated = Object.fromEntries(
		["entry", "version"].map((kind) => [
			kind,
			Object.fromEntries(
				Object.entries(rules[kind]).filter(
					([state]) => state !== ENTRY_WITHOUT_END_DATE,
				),
			),
		]),
	);

	return listQueryWords("entry", dated);
};
