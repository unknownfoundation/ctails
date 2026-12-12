// The judgement of the closed-words check, for one site's built pages: a value of a closed set (an enumeration of the
// product’s generated closed-set list) that a page shows is shown by its word, and every value of that set has its word in the site's or the
// family's locales. A page marks such an element `data-closed-set="<product>/<schema>#<field>"` (the closed set as the reader
// lists it), `data-closed-value="<the value>"` and `data-label="<the word's key>"`. `words` is the map
// closed-words/words.json holds: for each set a site shows, each value's word key. Pure: the sets and the words come as
// `context.closedSets()` and `context.word(key)`.
import { walk, lineage, collapse, textOf, isCode } from "../html.mjs";
import { isShown } from "../texts/judge.mjs";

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

const isWord = (word) =>
	typeof word === "string" ||
	(word !== null && typeof word === "object" && "one" in word);
const wordForms = (word) =>
	typeof word === "string"
		? [word]
		: [word.one, word.many].filter((form) => typeof form === "string");
const setName = (set) =>
	`${set.product}/${set.schema}${SET_SEPARATOR}${set.field}`;

// the rows of the words map no page of a held site shows the set of: a row that excuses nothing is a finding
export function staleSets(words, shownSets) {
	return Object.keys(words)
		.filter((name) => !shownSets.has(name))
		.map(
			(name) =>
				`closed-words/words.json maps the set ${name}, which no page of a held site shows`,
		);
}

export function judge({ site, pages, context, words = {} }) {
	const findings = [];
	const sets = new Map();
	for (const set of context.closedSets ? context.closedSets() : []) {
		const name = setName(set);
		const known = sets.get(name) ?? { values: new Set() };
		for (const value of set.values) known.values.add(value);
		sets.set(name, known);
	}
	const shownSets = new Set();
	const rawValues = new Set(
		[...sets.values()].flatMap((set) => [...set.values]),
	);
	let valuesShown = 0;
	for (const page of pages) {
		for (const node of walk(page.tree)) {
			if (
				node.type === "text" &&
				rawValues.has(collapse(node.text)) &&
				!isCode(node) &&
				isShown(node) &&
				![...lineage(node.parent)].some((parent) =>
					TEXT_MARKS.some((mark) => mark in parent.attributes),
				)
			) {
				findings.push(
					`${page.path}:${node.line}: unmarked closed value "${collapse(node.text)}"`,
				);
			}
			if (
				node.type !== "element" ||
				!(SET in node.attributes || VALUE in node.attributes)
			)
				continue;
			valuesShown++;
			const where = `${page.path}:${node.line}: <${node.name}>`;
			const name = node.attributes[SET];
			const value = node.attributes[VALUE];
			if (!name || value === undefined || value === "") {
				findings.push(
					`${where} carries ${SET} and ${VALUE} apart: a shown value of a closed set has both`,
				);
				continue;
			}
			const set = sets.get(name);
			if (!set) {
				findings.push(
					`${where} ${SET}="${name}" names no closed set in the product’s data/closed-sets.json`,
				);
				continue;
			}
			shownSets.add(name);
			if (!set.values.has(value)) {
				findings.push(
					`${where} shows the value "${value}", which the set ${name} does not hold`,
				);
				continue;
			}
			const key = node.attributes[LABEL];
			if (!key) {
				findings.push(
					`${where} shows the value "${value}" of ${name} with no ${LABEL}: the value has no word`,
				);
				continue;
			}
			const mapped = words[name]?.[value];
			if (mapped !== undefined && mapped !== key)
				findings.push(
					`${where} shows "${value}" of ${name} by the word ${key}, which closed-words/words.json maps to ${mapped}`,
				);
			const word = context.word(key);
			if (!isWord(word)) {
				findings.push(
					`${where} shows "${value}" of ${name} by the key ${key}, which names no word of the site or the family`,
				);
				continue;
			}
			const forms = wordForms(word);
			const text = collapse(textOf(node));
			if (
				!forms.some((form) => form.includes(PLACEHOLDER)) &&
				!forms.includes(text)
			)
				findings.push(
					`${where} shows "${text}" for "${value}" of ${name}; its word ${key} is "${forms.join('" or "')}"`,
				);
		}
	}
	for (const name of shownSets) {
		for (const value of sets.get(name).values) {
			const key = words[name]?.[value];
			if (key === undefined)
				findings.push(
					`${site}: the value "${value}" of the set ${name} has no word: closed-words/words.json maps none`,
				);
			else if (!isWord(context.word(key)))
				findings.push(
					`${site}: the value "${value}" of the set ${name} is mapped to ${key}, which names no word of the site or the family`,
				);
		}
		for (const value of Object.keys(words[name] ?? {}))
			if (!sets.get(name).values.has(value))
				findings.push(
					`${site}: closed-words/words.json maps "${value}" of ${name}, which the set does not hold`,
				);
	}
	return {
		findings,
		counts: { "shown values": valuesShown, "shown sets": shownSets.size },
		shownSets,
	};
}
