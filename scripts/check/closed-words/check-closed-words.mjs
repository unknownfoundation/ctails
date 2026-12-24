// Resolve a displayed enumeration through its registered word rather than deriving a key from the value.
import {
	listMarkupNodes,
	readAncestors,
	resolveCollapsedText,
	readTextContent,
} from "../../../src/shared/build/html.mjs";
import { isCode } from "../../shared/delivery/markup-evidence.mjs";
import { isShown } from "../texts/check-texts.mjs";
import { isLocaleWord } from "../locales/is-locale-word.mjs";

const SET = "data-closed-set";
const VALUE = "data-closed-value";
const LABEL = "data-label";
const SET_SEPARATOR = "#";
const PLACEHOLDER = "{";
const TEXT_MARKS = [
	SET,
	VALUE,
	LABEL,
	"data-field",
	"data-supplement",
	"data-count",
];

const resolveWordForms = (word) =>
	typeof word === "string"
		? [word]
		: [word.one, word.many].filter((form) => typeof form === "string");
const writeName = (set) =>
	`${set.product}/${set.schema}${SET_SEPARATOR}${set.field}`;

export const resolveStaleWordSets = (words, shownSets) => {
	return Object.keys(words)
		.filter((name) => !shownSets.has(name))
		.map(
			(name) =>
				`closed-words/words.json maps the set ${name}, which no page of a held site shows`,
		);
};

const isUnmarkedValue = (node, rawValues) => {
	return (
		node.type === "text" &&
		rawValues.has(resolveCollapsedText(node.text)) &&
		!isCode(node) &&
		isShown(node) &&
		![...readAncestors(node.parent)].some((parent) =>
			TEXT_MARKS.some((mark) => mark in parent.attributes),
		)
	);
};

const checkMarkedValue = (
	node,
	path,
	{ sets, shownSets, words, context, findings },
) => {
	const where = `${path}:${node.line}: <${node.name}>`;
	const name = node.attributes[SET];
	const value = node.attributes[VALUE];

	if (!name || value === undefined || value === "") {
		findings.push(
			`${where} carries ${SET} and ${VALUE} apart: a shown value of a closed set has both`,
		);

		return;
	}

	const set = sets.get(name);

	if (!set) {
		findings.push(
			`${where} ${SET}="${name}" names no closed set in the product’s data/closed-sets.json`,
		);

		return;
	}
	shownSets.add(name);
	if (!set.values.has(value)) {
		findings.push(
			`${where} shows the value "${value}", which the set ${name} does not hold`,
		);

		return;
	}

	const key = node.attributes[LABEL];

	if (!key) {
		findings.push(
			`${where} shows the value "${value}" of ${name} with no ${LABEL}: the value has no word`,
		);

		return;
	}

	const mapped = words[name]?.[value];

	if (mapped !== undefined && mapped !== key)
		findings.push(
			`${where} shows "${value}" of ${name} by the word ${key}, which closed-words/words.json maps to ${mapped}`,
		);

	const word = context.readWord(key);

	if (!isLocaleWord(word)) {
		findings.push(
			`${where} shows "${value}" of ${name} by the key ${key}, which names no word of the site or the family`,
		);

		return;
	}

	const forms = resolveWordForms(word);
	const text = resolveCollapsedText(readTextContent(node));

	if (
		!(forms.some((form) => form.includes(PLACEHOLDER)) || forms.includes(text))
	)
		findings.push(
			`${where} shows "${text}" for "${value}" of ${name}; its word ${key} is "${forms.join('" or "')}"`,
		);
};

const checkWordMap = (
	product,
	{ sets, shownSets, words, context, findings },
) => {
	for (const name of shownSets) {
		for (const value of sets.get(name).values) {
			const key = words[name]?.[value];
			if (key === undefined)
				findings.push(
					`${product}: the value "${value}" of the set ${name} has no word: closed-words/words.json maps none`,
				);
			else if (!isLocaleWord(context.readWord(key)))
				findings.push(
					`${product}: the value "${value}" of the set ${name} is mapped to ${key}, which names no word of the site or the family`,
				);
		}
		for (const value of Object.keys(words[name] ?? {}))
			if (!sets.get(name).values.has(value))
				findings.push(
					`${product}: closed-words/words.json maps "${value}" of ${name}, which the set does not hold`,
				);
	}
};

export const checkClosedWords = ({
	site: product,
	pages,
	context,
	words = {},
}) => {
	const findings = [];
	const sets = new Map();

	for (const set of context.listClosedSets ? context.listClosedSets() : []) {
		const name = writeName(set);
		const known = sets.get(name) ?? { values: new Set() };
		for (const value of set.values) known.values.add(value);
		sets.set(name, known);
	}

	const shownSets = new Set();
	const rawValues = new Set(
		[...sets.values()].flatMap((set) => [...set.values]),
	);
	const inspection = { sets, shownSets, words, context, findings };
	let valuesShown = 0;

	for (const page of pages) {
		for (const node of listMarkupNodes(page.tree)) {
			if (isUnmarkedValue(node, rawValues)) {
				findings.push(
					`${page.path}:${node.line}: unmarked closed value "${resolveCollapsedText(node.text)}"`,
				);
			}
			if (
				node.type !== "element" ||
				!(SET in node.attributes || VALUE in node.attributes)
			)
				continue;
			valuesShown++;
			checkMarkedValue(node, page.path, inspection);
		}
	}
	checkWordMap(product, inspection);

	return {
		findings,
		counts: { "shown values": valuesShown, "shown sets": shownSets.size },
		shownSets,
	};
};
