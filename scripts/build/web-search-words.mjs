// Ship only the web search words each runtime can use.
import { openSourceFiles } from "../repository/source-files.mjs";
import { join } from "node:path";
import { CROSS_PRODUCT_ROOT } from "./places.mjs";
import { inspectWebSearchRules } from "./web-search-catalogue.mjs";

const search = JSON.parse(
	openSourceFiles().read(
		join(CROSS_PRODUCT_ROOT, "locales/search.json"),
		"utf8",
	),
);

export function requireWebSearchRules() {
	const { findings } = inspectWebSearchRules(search.webSearch);
	if (findings.length)
		throw new Error(
			"Invalid family Search the web catalogue: " + findings.join("\n"),
		);
}

function keysOf(tree, prefix) {
	return Object.entries(tree).flatMap(([key, value]) => {
		const path = prefix + "." + key;
		return typeof value === "string" ? [path] : keysOf(value, path);
	});
}

function queryWords(type, rules) {
	const prefix = "search.webSearch." + type;
	const routeKeys = keysOf(rules, prefix + "._rules");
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
		prefix + ".template",
		...routeKeys,
		...Array.from(phrases, (phrase) => prefix + ".phrases." + phrase),
	];
}

export function webSearchAnswerWords(mode) {
	const { _rules: rules } = search.webSearch.answer;
	return [
		"search.webSearch.label",
		"search.webSearch.questionName",
		"common.newTab",
		"search.webSearch.answer.picked",
		...queryWords("answer", mode ? { [mode]: rules[mode] } : rules),
	];
}

export function webSearchDatedEntryWords() {
	const { _rules: rules } = search.webSearch.entry;
	const dated = Object.fromEntries(
		["entry", "version"].map((kind) => [
			kind,
			Object.fromEntries(
				Object.entries(rules[kind]).filter(
					([state]) => state !== "no-new-customers",
				),
			),
		]),
	);
	return queryWords("entry", dated);
}
