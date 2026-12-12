// Script and template literals are checked for copies of content, locale and configuration strings.
// The leftovers check (docs/development/code.md, Values): a value of an app's content, words or config that its
// code or templates write as a literal: a string of five characters or more, quoted in a script or a template (or
// standing as a text in an HTML partial), equal to a string held in its content/, locales/ or config/, or in the
// shared locales/ (which every app reads). It lists them; it does not judge
// whether two equal strings mean the same. Not counted: comments; a named constant's value (`const UPPER_SNAKE = …`,
// the place where an id of the data's contract is named once); a class attribute's value in markup; the names
// JavaScript's typeof gives. The script scan reads ordinary single-line literals and literals in template expressions.
// It does not assemble phrases from fragments or scan attributes inside script template text. The counted unit is a
// script or template in an app that holds data strings. If none are found, the check fails.
//
//   node scripts/check/leftovers.mjs [<site>] [--root=<folder>]
import { join } from "node:path";
import { checkHeldSourceFindings } from "./script/held-source-findings.mjs";
import {
	parseScript,
	scriptNodes,
	readString,
	isNamedConstant,
} from "./script/program.mjs";
import { ROOT, APPS, rel, read, walk, report, walkAppCode } from "./lib.mjs";

const MIN = 5;
const SITE_LOCALES = join(ROOT, "src/shared", "locales");
const TYPE_NAMES = new Set([
	"object",
	"string",
	"number",
	"boolean",
	"function",
	"undefined",
	"symbol",
	"bigint",
]);
const CLASS_ATTR = "class=";

function scriptLiterals(source, path) {
	const excluded = new Set();
	const phrases = [];
	const program = parseScript(source, path);
	for (const { node } of scriptNodes(program)) {
		if (
			node.type === "VariableDeclarator" &&
			isNamedConstant(node.id) &&
			node.init
		) {
			for (const { node: member } of scriptNodes(node.init))
				excluded.add(member);
		}
		const phrase = readString(node);
		if (phrase !== undefined && !excluded.has(node)) {
			phrases.push(phrase);
		}
	}
	return phrases;
}

function markupLiterals(source) {
	const text = source.replace(/<!--[\s\S]*?-->/g, "");
	const quoted = [...text.matchAll(/(['"])((?:\\.|(?!\1).){5,})\1/g)]
		.filter(
			(match) =>
				text.slice(match.index - CLASS_ATTR.length, match.index) !== CLASS_ATTR,
		)
		.map((match) => match[2])
		.filter((phrase) => !TYPE_NAMES.has(phrase));
	const shown = [...text.matchAll(/>([^<>{}]{5,})</g)].map((match) =>
		match[1].trim(),
	);
	return [...quoted, ...shown];
}

const findings = [];
const copiedStrings = [];

let appsRead = 0;
let filesRead = 0;

function strings(v, acc) {
	if (typeof v === "string") {
		if (v.length >= MIN) acc.add(v);
	} else if (Array.isArray(v))
		v.forEach((x) => {
			strings(x, acc);
		});
	else if (v && typeof v === "object")
		for (const [k, x] of Object.entries(v))
			if (k !== "note" && !k.startsWith("$")) strings(x, acc);
	return acc;
}

for (const a of APPS) {
	const A = join(ROOT, "src", a);
	const held = new Set();
	const places = [
		join(ROOT, "data", a, "content"),
		join(A, "locales"),
		join(A, "config"),
		SITE_LOCALES,
	];
	for (const d of places)
		for (const f of walk(
			d,
			(n) =>
				n.endsWith(".json") &&
				!n.endsWith(".schema.json") &&
				n !== "keyboard.json",
		))
			strings(JSON.parse(read(f)), held);
	if (!held.size) continue;
	appsRead++;
	for (const f of walkAppCode(
		A,
		(n) => n !== "render-pages.mjs" && /\.(m?js|html)$/.test(n),
	)) {
		filesRead++;
		const source = read(f);
		const phrases = f.endsWith(".html")
			? markupLiterals(source)
			: scriptLiterals(source, rel(f)).filter(
					(phrase) => !TYPE_NAMES.has(phrase),
				);
		const seen = new Set();
		for (const phrase of phrases) {
			if (!held.has(phrase) || seen.has(phrase)) continue;
			seen.add(phrase);
			copiedStrings.push({
				path: rel(f),
				subject: phrase,
				message: `${rel(f)}: "${phrase.slice(0, 60)}" is held in the app's data`,
			});
		}
	}
}
checkHeldSourceFindings("leftovers", copiedStrings, findings);
report("leftovers", findings, [
	[
		filesRead,
		"source files",
		"no script or template under an app that holds data strings",
	],
	[appsRead, "apps"],
]);
