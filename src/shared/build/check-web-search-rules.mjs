// One route contract makes every Search the web surface and query slot checkable without a built page.
import { buildWebSearch } from "../sources/web-search.mjs";
import {
	REPLACEMENT_NAMED,
	REPLACEMENT_NONE,
	REPLACEMENT_NOT_RECORDED,
} from "../consts/replacement-status.mjs";
const UNFILLED_BRACE = /[{}]/;
const VERDICTS = ["right", "wrong", "late"];
const ANSWERS = ["One", "Two"];
const REPLACEMENTS = [
	REPLACEMENT_NAMED,
	REPLACEMENT_NONE,
	REPLACEMENT_NOT_RECORDED,
];
export const ENTRY_WITHOUT_END_DATE = "no-new-customers";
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

const buildRouteExamples = () => {
	const buildAnswerExample = (mode, count, { moment, omitted = false }) => {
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
	const buildEntryExample = (kind, moment, replacement) => [
		`entry._rules.${kind}.${moment}.${replacement}`,
		{
			type: "entry",
			kind,
			moment,
			replacement,
			service: "Example",
			state: "Shown state",
			destination:
				replacement === REPLACEMENT_NOT_RECORDED ? "" : "Shown destination",
		},
	];

	return [
		...["single", "pair"].flatMap((count) =>
			VERDICTS.map((moment) => buildAnswerExample("pick", count, { moment })),
		),
		...VERDICTS.map((moment) =>
			buildAnswerExample("aloud", "single", { moment }),
		),
		buildAnswerExample("aloud", "single", {
			moment: "unmarked",
			omitted: true,
		}),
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
			["end-date-set", "shut-down", ENTRY_WITHOUT_END_DATE].flatMap((moment) =>
				REPLACEMENTS.map((replacement) =>
					buildEntryExample(kind, moment, replacement),
				),
			),
		),
		buildEntryExample("rename", "renamed", "renamed"),
	];
};

const listLeaves = (value, path) => {
	if (!value || typeof value !== "object" || Array.isArray(value))
		return [[path, value]];

	return Object.entries(value).flatMap(([key, child]) =>
		listLeaves(child, `${path}.${key}`),
	);
};

const hasExpectedSlots = (template, expected) => {
	if (typeof template !== "string") return false;

	const slots = [...template.matchAll(/\{(\w+)\}/g)].map(([, slot]) => slot);

	return (
		slots.length === expected.length &&
		expected.every((slot) => slots.includes(slot)) &&
		!UNFILLED_BRACE.test(template.replace(/\{\w+\}/g, ""))
	);
};

const listRuleStructureFindings = (catalogue, routes, expectedPaths) => {
	const findings = [];

	for (const [type, slots] of Object.entries(TEMPLATES)) {
		if (!hasExpectedSlots(catalogue?.[type]?.template, slots))
			findings.push(`${type}.template must bind each of ${slots.join(", ")}`);
	}
	if (!hasExpectedSlots(catalogue?.answer?.picked, ["pick"]))
		findings.push("answer.picked must bind the pick");
	for (const path of routes.keys())
		if (!expectedPaths.has(path))
			findings.push(`Unknown Search the web rule ${path}`);

	return findings;
};

const listPhraseFindings = (catalogue, types, phrases) => {
	const findings = [];

	for (const type of types) {
		for (const [path, phrase] of listLeaves(
			catalogue?.[type]?.phrases,
			`${type}.phrases`,
		)) {
			if (!phrases.has(path))
				findings.push(`Unused Search the web phrase ${path}`);
			else if (typeof phrase !== "string" || UNFILLED_BRACE.test(phrase))
				findings.push(`Invalid Search the web phrase ${path}`);
		}
	}

	return findings;
};

export const checkWebSearchRules = (catalogue) => {
	const examples = buildRouteExamples();
	const expectedPaths = new Set(examples.map(([path]) => path));
	const types = Object.keys(TEMPLATES);
	const routes = new Map(
		types.flatMap((type) =>
			listLeaves(catalogue?.[type]?._rules, `${type}._rules`),
		),
	);
	const words = new Map(listLeaves(catalogue, "search.webSearch"));
	const readCatalogueWord = (key) => words.get(key);
	const findings = listRuleStructureFindings(catalogue, routes, expectedPaths);
	const phrases = new Set();

	for (const [path, subject, omitted] of examples) {
		const phrase = routes.get(path);
		if (
			typeof phrase !== "string" ||
			(phrase === "omitLink") !== Boolean(omitted)
		) {
			findings.push(`Missing or invalid Search the web rule ${path}`);
			continue;
		}
		if (!omitted) phrases.add(`${subject.type}.phrases.${phrase}`);
		try {
			buildWebSearch(subject, readCatalogueWord);
		} catch (error) {
			findings.push(`${path}: ${error.message}`);
		}
	}
	findings.push(...listPhraseFindings(catalogue, types, phrases));

	return { findings: [...new Set(findings)], rules: routes.size };
};
