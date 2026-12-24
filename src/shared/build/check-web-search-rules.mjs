// One route contract makes every Search the web surface and query slot checkable without a built page.

import { isRecord } from "../is-record.mjs";
import {
	ANSWER_COUNT_SINGLE,
	ANSWER_COUNT_PAIR,
	WEB_SEARCH_OMIT_LINK,
	WEB_SEARCH_WORD_PREFIX,
} from "../consts/web-search-routes.mjs";
import {
	buildWebSearch,
	buildSectionRuleKey,
	hasSearchPick,
} from "../sources/web-search.mjs";
import {
	REPLACEMENT_NAMED,
	REPLACEMENT_NONE,
	REPLACEMENT_NOT_RECORDED,
} from "../consts/replacement-status.mjs";

const unfilledBrace = /[{}]/;

const verdicts = ["right", "wrong", "late"];

const answers = ["One", "Two"];

const replacements = [
	REPLACEMENT_NAMED,
	REPLACEMENT_NONE,
	REPLACEMENT_NOT_RECORDED,
];

const templates = {
	answer: ["context", "ask", "answer", "picked", "phrase"],
	section: ["service", "subHeading", "parent", "items", "phrase"],
	entry: ["service", "state", "destination", "phrase"],
};

const buildAnswerExample = (mode, count, { moment, omitted = false }) => {
	const choices = count === ANSWER_COUNT_SINGLE ? answers.slice(0, 1) : answers;
	const pick = hasSearchPick(mode, moment) ? choices : [];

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

const buildRouteExamples = (siteRoutes) => {
	const {
		sections,
		omittedSections,
		entryKinds,
		entryMoments,
		renameKind,
		renameMoment,
	} = siteRoutes;

	return [
		...[ANSWER_COUNT_SINGLE, ANSWER_COUNT_PAIR].flatMap((count) =>
			verdicts.map((moment) => buildAnswerExample("pick", count, { moment })),
		),
		...verdicts.map((moment) =>
			buildAnswerExample("aloud", ANSWER_COUNT_SINGLE, { moment }),
		),
		buildAnswerExample("aloud", ANSWER_COUNT_SINGLE, {
			moment: "unmarked",
			omitted: true,
		}),
		...sections.map((kind) => [
			buildSectionRuleKey(kind),
			{
				type: "section",
				kind,
				service: "Example",
				subHeading: "Shown heading",
			},
			omittedSections.includes(kind),
		]),
		...entryKinds.flatMap((kind) =>
			entryMoments.flatMap((moment) =>
				replacements.map((replacement) =>
					buildEntryExample(kind, moment, replacement),
				),
			),
		),
		buildEntryExample(renameKind, renameMoment, renameMoment),
	];
};

const listLeaves = (value, path) => {
	if (!isRecord(value)) return [[path, value]];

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
		!unfilledBrace.test(template.replace(/\{\w+\}/g, ""))
	);
};

const listRuleStructureFindings = (catalogue, routes, expectedPaths) => {
	const findings = [];

	for (const [type, slots] of Object.entries(templates)) {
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
			else if (typeof phrase !== "string" || unfilledBrace.test(phrase))
				findings.push(`Invalid Search the web phrase ${path}`);
		}
	}

	return findings;
};

export const checkWebSearchRules = (catalogue, siteRoutes) => {
	const examples = buildRouteExamples(siteRoutes);
	const expectedPaths = new Set(examples.map(([path]) => path));
	const types = Object.keys(templates);
	const routes = new Map(
		types.flatMap((type) =>
			listLeaves(catalogue?.[type]?._rules, `${type}._rules`),
		),
	);
	const words = new Map(listLeaves(catalogue, WEB_SEARCH_WORD_PREFIX));
	const readCatalogueWord = (key) => words.get(key);
	const findings = listRuleStructureFindings(catalogue, routes, expectedPaths);
	const phrases = new Set();

	for (const [path, subject, omitted] of examples) {
		const phrase = routes.get(path);
		if (
			typeof phrase !== "string" ||
			(phrase === WEB_SEARCH_OMIT_LINK) !== Boolean(omitted)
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
