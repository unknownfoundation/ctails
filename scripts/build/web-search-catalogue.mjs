// The route contract keeps every Search the web surface and query slot checkable before a product is built.
import { buildWebSearch } from "../../src/shared/views/sources/web-search.mjs";
const VERDICTS = ["right", "wrong", "late"];
const ANSWERS = ["One", "Two"];
const NO_REPLACEMENT = "not-recorded";
const REPLACEMENTS = ["named", "none-named", NO_REPLACEMENT];
const SECTIONS = [
	"use",
	"else",
	"how-it-works",
	"requirements",
	"access",
	"connectivity",
	"limits",
	"best-practices",
	"comps",
	"settings",
	"types",
	"comparison",
	"what-is-paid-for",
	"what-makes-the-bill-grow",
	"cost-against-a-neighbour",
];
const TEMPLATES = {
	answer: ["context", "ask", "answer", "picked", "phrase"],
	section: ["service", "subHeading", "parent", "items", "phrase"],
	entry: ["service", "state", "destination", "phrase"],
};

function routeExamples() {
	const answer = (mode, count, moment, omitted = false) => {
		const choices = ANSWERS.slice(0, count === "pair" ? ANSWERS.length : 1);
		const pick = mode === "pick" && moment !== "late" ? choices : [];
		return [
			`answer._rules.${mode}.${count}.${moment}`,
			{
				type: "answer",
				mode,
				moment,
				ask: "Which fits?",
				answer: choices,
				pick,
			},
			omitted,
		];
	};
	const entry = (kind, moment, replacement) => [
		`entry._rules.${kind}.${moment}.${replacement}`,
		{
			type: "entry",
			kind,
			moment,
			replacement,
			service: "Example",
			state: "Shown state",
			destination: replacement === NO_REPLACEMENT ? "" : "Shown destination",
		},
	];
	return [
		...["single", "pair"].flatMap((count) =>
			VERDICTS.map((moment) => answer("pick", count, moment)),
		),
		...VERDICTS.map((moment) => answer("aloud", "single", moment)),
		answer("aloud", "single", "unmarked", true),
		...SECTIONS.map((kind) => [
			`section._rules.${kind}`,
			{
				type: "section",
				kind,
				service: "Example",
				subHeading: "Shown heading",
			},
			kind === "use" || kind === "else",
		]),
		...["entry", "version"].flatMap((kind) =>
			["end-date-set", "shut-down", "no-new-customers"].flatMap((moment) =>
				REPLACEMENTS.map((replacement) => entry(kind, moment, replacement)),
			),
		),
		entry("rename", "renamed", "renamed"),
	];
}

function leaves(value, path) {
	if (!value || typeof value !== "object" || Array.isArray(value))
		return [[path, value]];
	return Object.entries(value).flatMap(([key, child]) =>
		leaves(child, path + "." + key),
	);
}

function slotsMatch(template, expected) {
	if (typeof template !== "string") return false;
	const slots = [...template.matchAll(/\{(\w+)\}/g)].map(([, slot]) => slot);
	return (
		slots.length === expected.length &&
		expected.every((slot) => slots.includes(slot)) &&
		!/[{}]/.test(template.replace(/\{\w+\}/g, ""))
	);
}

export function inspectWebSearchRules(catalogue) {
	const examples = routeExamples();
	const expected = new Set(examples.map(([path]) => path));
	const types = Object.keys(TEMPLATES);
	const routes = new Map(
		types.flatMap((type) =>
			leaves(catalogue?.[type]?._rules, type + "._rules"),
		),
	);
	const words = new Map(leaves(catalogue, "search.webSearch"));
	const word = (key) => words.get(key);
	const findings = [];
	for (const [type, slots] of Object.entries(TEMPLATES)) {
		if (!slotsMatch(catalogue?.[type]?.template, slots))
			findings.push(type + ".template must bind each of " + slots.join(", "));
	}
	if (!slotsMatch(catalogue?.answer?.picked, ["pick"]))
		findings.push("answer.picked must bind the pick");
	for (const path of routes.keys())
		if (!expected.has(path))
			findings.push("Unknown Search the web rule " + path);
	const phrases = new Set();
	for (const [path, subject, omitted] of examples) {
		const phrase = routes.get(path);
		if (
			typeof phrase !== "string" ||
			(phrase === "omitLink") !== Boolean(omitted)
		) {
			findings.push("Missing or invalid Search the web rule " + path);
			continue;
		}
		if (!omitted) phrases.add(subject.type + ".phrases." + phrase);
		try {
			buildWebSearch(subject, word);
		} catch (error) {
			findings.push(path + ": " + error.message);
		}
	}
	for (const type of types) {
		for (const [path, phrase] of leaves(
			catalogue?.[type]?.phrases,
			type + ".phrases",
		)) {
			if (!phrases.has(path))
				findings.push("Unused Search the web phrase " + path);
			else if (typeof phrase !== "string" || /[{}]/.test(phrase))
				findings.push("Invalid Search the web phrase " + path);
		}
	}
	return { findings: [...new Set(findings)], rules: routes.size };
}
