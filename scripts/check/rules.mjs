// Game registrations match their rule files, the rules manager owns reads and rules text uses slots for rule values.
// The rules check (docs/development/code.md, Values): an app's rules, config/rules/<name>.json, hold rules alone
// and are read by its rules reader alone. It fails where application code other than the reader
// reads config/rules/; where a settings key has no code consumer; where the games config/site.json lists and the rules files are not the same; where a file named
// rule-sections.json stands in an app anywhere but its content/ (a copy is a second path the rule sheet is read by, and
// two copies drift; the app's built output is not read); and where a rules word
// (locales/rules.json) holds a figure, or spells a count or ordinal, outside a slot the rules fill. A count word may stand
// where it counts nothing a rule holds: each such phrase is listed below with what it is. Its unit is a key of a rules
// file, with the files counted beside; a run that reads none ends red, a run narrowed to a site with no rules included.
//
//   node scripts/check/rules.mjs [<site>] [--root=<folder>]
import { join } from "node:path";
import {
	pathExists,
	APPS,
	ROOT,
	rel,
	read,
	walk,
	report,
	walkAppCode,
} from "./lib.mjs";
import { openSourceFiles } from "../repository/source-files.mjs";
import { decodedLiteral, lexemes } from "./interface-words/lexemes.mjs";
import {
	buildNumericRuleLine as numericRuleLine,
	findRuleSheetProblems as ruleSheetProblems,
} from "../../src/cloudforest/features/rules/views/rule-sheet.mjs";

const RULE_READER = "pages/rules.mjs";
const RULE_SECTIONS_FILE = "rule-sections.json";
const RULE_SECTIONS_HOME = `content/${RULE_SECTIONS_FILE}`;
const IDENTIFIER = /^[\p{ID_Start}$_][\p{ID_Continue}$]*$/u;
const BEFORE_EXPRESSION = new Set([
	"return",
	"throw",
	"yield",
	"await",
	"case",
	"typeof",
	"void",
	"delete",
	"in",
	"of",
	"instanceof",
]);
// the count words a rules word may hold only through a slot
const COUNTS = [
	"one",
	"two",
	"three",
	"four",
	"five",
	"six",
	"seven",
	"eight",
	"nine",
	"ten",
	"eleven",
	"twelve",
];
const ORDINALS = [
	"first",
	"second",
	"third",
	"fourth",
	"fifth",
	"sixth",
	"seventh",
	"eighth",
	"ninth",
	"tenth",
	"eleventh",
	"twelfth",
	"thirteenth",
	"fourteenth",
	"fifteenth",
	"sixteenth",
	"seventeenth",
	"eighteenth",
	"nineteenth",
	"twentieth",
	"thirtieth",
	"fortieth",
	"fiftieth",
	"sixtieth",
	"seventieth",
	"eightieth",
	"ninetieth",
	"hundredth",
	"thousandth",
];
// a count word that counts nothing a rule holds, with what it is
const NOT_A_RULE = [
	"two against two", // the name of the teams' way of playing
	"picks one", // one of the open cards, a pronoun
	"of one service", // a set is made of a single service or group
	"one answer a turn", // a turn is one answer, in every game
];
const SLOT = /\{\w+\}/g;
const FIGURE = /\d/;
const findings = [];
let filesRead = 0;
let keysRead = 0;

// a script's text with its comments blanked
const code = (t) =>
	t.replace(/\/\*[\s\S]*?\*\//g, "").replace(/(^|[^:'"`\\])\/\/.*$/gm, "$1");
function collectProperties(tokens, properties) {
	for (const [index, token] of tokens.entries()) {
		const previous = tokens[index - 1];
		const afterDot =
			previous?.kind === "code" &&
			(previous.value === "." || previous.value === "?.");
		if (afterDot && token.kind === "code" && IDENTIFIER.test(token.value))
			properties.add(token.value);
		if (token.kind === "group") {
			const [key] = token.children;
			const afterReceiver =
				(previous?.kind === "group" &&
					(previous.value === "(" || previous.value === "[")) ||
				(previous?.kind === "code" &&
					IDENTIFIER.test(previous.value) &&
					!BEFORE_EXPRESSION.has(previous.value));
			if (
				token.value === "[" &&
				(afterDot || afterReceiver) &&
				token.children.length === 1 &&
				key.kind === "text" &&
				!key.slots.length
			)
				properties.add(decodedLiteral(key.value));
			collectProperties(token.children, properties);
		}
		for (const slot of token.slots ?? [])
			collectProperties(slot.tokens, properties);
	}
}
// every string of a words file, with its key
function strings(v, key, acc) {
	if (typeof v === "string") acc.push([key, v]);
	else if (v && typeof v === "object")
		for (const [k, x] of Object.entries(v))
			strings(x, key ? `${key}.${k}` : k, acc);
	return acc;
}

function numericPaths(value, path = "") {
	if (typeof value === "number") return [path];
	if (Array.isArray(value))
		return [
			...new Set(value.flatMap((entry) => numericPaths(entry, path + "[]"))),
		];
	if (!value || typeof value !== "object") return [];
	return Object.entries(value).flatMap(([key, entry]) =>
		numericPaths(entry, path ? path + "." + key : key),
	);
}

for (const a of APPS) {
	const A = join(ROOT, "src", a);
	const quiz = a === "cloudballoon";
	const dir = join(A, "config", ...(quiz ? [] : ["rules"]));
	if (!pathExists(dir)) continue;
	const files = quiz
		? pathExists(join(dir, "quiz-rules.json"))
			? ["quiz-rules.json"]
			: []
		: openSourceFiles(ROOT)
				.entries(dir)
				.map((entry) => entry.name)
				.filter((n) => n.endsWith(".json") && !n.endsWith(".schema.json"))
				.sort();
	if (!files.length) continue;
	const reader = join(A, quiz ? "pages/quiz-rules.mjs" : RULE_READER);
	if (!pathExists(reader))
		findings.push(`src/${a}: has config/rules/ and no ${RULE_READER}`);
	const properties = new Set();
	for (const file of walkAppCode(A, (name) => /\.m?js$/.test(name))) {
		const source = read(file);
		if (
			file !== reader &&
			/config\/quiz-rules|quiz-rules\.json|config\/rules|['"]config['"]\s*,\s*['"]rules['"]|['"]rules['"]\s*,\s*[^)]*\.json/.test(
				code(source),
			)
		) {
			findings.push(
				`${rel(file)}: reads config/rules/, which ${RULE_READER} alone reads`,
			);
		}
		collectProperties(lexemes(source), properties);
	}
	const wordPath = join(A, "locales", "rules.json");
	const locale = pathExists(wordPath) ? JSON.parse(read(wordPath)) : {};
	for (const ruleFile of files) {
		filesRead++;
		const rule = JSON.parse(read(join(dir, ruleFile)));
		if (a === "cloudforest")
			for (const key of numericPaths(rule)) {
				const line = numericRuleLine(ruleFile.slice(0, -".json".length), key);
				if (
					!line ||
					typeof line
						.split(".")
						.reduce((entry, part) => entry?.[part], locale) !== "string"
				) {
					findings.push(
						`src/${a}/config/rules/${ruleFile}: "${key}" has no rules mapping`,
					);
				}
			}
		for (const key of Object.keys(rule)) {
			keysRead++;
			if (!properties.has(key))
				findings.push(
					`src/${a}/config/rules/${ruleFile}: "${key}" has no code consumer`,
				);
		}
	}
	// the rule sections stand once, in the app's content
	for (const f of [A, join(ROOT, "data", a)].flatMap((folder) =>
		walk(folder, (n) => n === RULE_SECTIONS_FILE),
	)) {
		if (rel(f) !== `data/${a}/${RULE_SECTIONS_HOME}`)
			findings.push(
				`${rel(f)}: a second file of ${RULE_SECTIONS_FILE}; its one home is data/${a}/${RULE_SECTIONS_HOME}`,
			);
	}
	// the games the site lists are the rules files
	const site = join(A, "config", "site.json");
	const games = pathExists(site) ? JSON.parse(read(site)).games : undefined;
	if (games) {
		const have = files.map((n) => n.replace(/\.json$/, ""));
		for (const g of games)
			if (!have.includes(g))
				findings.push(
					`src/${a}: the game "${g}" has no config/rules/${g}.json`,
				);
		for (const g of have)
			if (!games.includes(g))
				findings.push(
					`src/${a}/config/rules/${g}.json: no game of config/site.json`,
				);
	}
	// no figure and no count in a rules word but through a slot
	if (!pathExists(wordPath)) continue;
	if (a === "cloudforest")
		findings.push(...ruleSheetProblems(locale.sheet, games));
	for (const [k, v] of strings(locale, "rules", [])) {
		if (/^rules\.count[A-Z]/.test(k)) continue;
		const bare = v.replace(SLOT, ""),
			plain = NOT_A_RULE.reduce(
				(t, p) => t.replace(new RegExp(p, "gi"), ""),
				bare,
			);
		if (FIGURE.test(bare))
			findings.push(
				`src/${a}/locales/rules.json: ${k} holds a figure; a rule's value is a slot`,
			);
		const count = [...COUNTS, ...ORDINALS].find((c) =>
			new RegExp(`\\b${c}\\b`, "i").test(plain),
		);
		if (count)
			findings.push(
				`src/${a}/locales/rules.json: ${k} spells "${count}"; a rule's value is a slot`,
			);
	}
}

report("rules", findings, [
	[keysRead, "rule keys", "no app holds a config/rules/ file with a key"],
	[filesRead, "rules files"],
]);
