// Ship only the web search words each runtime can use.

import { WEB_SEARCH_OMIT_LINK } from "../consts/web-search-routes.mjs";
import { buildSourceFileReader } from "./source-files.mjs";
import { join } from "node:path";
import { readFamilySourcePath, readSiteRegistry } from "./places.mjs";
import { checkWebSearchRules } from "./check-web-search-rules.mjs";
import { readSourceRecord } from "./source-record.mjs";
import { WEB_SEARCH_LABEL } from "../sources/web-search-config.mjs";
import { LOCALE_FOLDER } from "./words.mjs";

const SEARCH_WORDS = join(LOCALE_FOLDER, "search.mjs");

let catalogue;

const readSearchCatalogue = () => {
	catalogue ??= readSourceRecord(
		buildSourceFileReader().read(
			join(readFamilySourcePath(), SEARCH_WORDS),
			"utf8",
		),
	);
	return catalogue.webSearch;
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

	phrases.delete(WEB_SEARCH_OMIT_LINK);

	return [
		`${prefix}.template`,
		...routeKeys,
		...Array.from(phrases, (phrase) => `${prefix}.phrases.${phrase}`),
	];
};

export const requireWebSearchRules = () => {
	const { findings } = checkWebSearchRules(
		readSearchCatalogue(),
		readSiteRegistry().WEB_SEARCH_SITE_ROUTES,
	);

	if (findings.length)
		throw new Error(
			`Invalid family Search the web catalogue: ${findings.join("\n")}`,
		);
};

export const listWebSearchAnswerWords = (mode) => {
	const { _rules: rules } = readSearchCatalogue().answer;

	return [
		WEB_SEARCH_LABEL,
		"search.webSearch.questionName",
		"common.newTab",
		"search.webSearch.answer.picked",
		...listQueryWords("answer", mode ? { [mode]: rules[mode] } : rules),
	];
};

export const listWebSearchDatedEntryWords = () => {
	const { _rules: rules } = readSearchCatalogue().entry;
	const { entryKinds, undatedMoment } =
		readSiteRegistry().WEB_SEARCH_SITE_ROUTES;
	const dated = Object.fromEntries(
		entryKinds.map((kind) => [
			kind,
			Object.fromEntries(
				Object.entries(rules[kind]).filter(
					([state]) => state !== undatedMoment,
				),
			),
		]),
	);

	return listQueryWords("entry", dated);
};
