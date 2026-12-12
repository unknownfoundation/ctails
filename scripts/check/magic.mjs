// Styles use tokens for measured values and scripts use named constants for numbers outside the allowed forms.
// The magic values check: in a component's or the shared stylesheet, a length, duration, angle or colour written raw
// instead of a token; in a site's script or template, the shared features, the tests and the scripts, a number other
// than 0, 1, -1 or 2 that is not a named constant's value. Not counted: a media query's condition, 0, 100% / 50% of a
// box, 100 of the window (100vh, 100vw and their small and dynamic forms: the whole window, as 100% is the whole box),
// `* 1em`, which only gives a token's number its unit, and what a string or a regular expression holds. Tokens files,
// the bundles, the built pages and Node test suites with literal assertions (tests/unit/ and tests/table/) are not
// read. Its unit is a stylesheet or a script; a run that reads none ends red.
// A standard radix in a number conversion is part of its notation, not a measured or rule value.
//
//   node scripts/check/magic.mjs [<site>] [--root=<folder>]
import { join } from "node:path";
import { checkHeldSourceFindings } from "./script/held-source-findings.mjs";
import {
	parseScript,
	isNamedConstant,
	scriptNodes,
} from "./script/program.mjs";
import {
	ROOT,
	APPS,
	only,
	rel,
	read,
	walk,
	report,
	walkAppCode,
} from "./lib.mjs";

const RAW_CSS =
	/(?<![\w.#-])(-?\d*\.?\d+)(px|rem|em|ms|s|deg|vh|vw|ch)(?![\w-])|#[0-9a-fA-F]{3,8}\b|\brgba?\(/g;
const ALLOWED_NUMBERS = new Set([0, 1, -1, 2]);
const MIN_RADIX = 2;
const MAX_RADIX = 36;
const WHOLE_WINDOW = /^100(s|d|l)?v[hw]$/;
const findings = [];
const rawNumbers = [];
let filesRead = 0;

function css(f) {
	filesRead++;
	const text = read(f)
		.replace(/\/\*[\s\S]*?\*\//g, (c) => c.replace(/[^\n]/g, " "))
		.replace(/@(media|container|supports)\b[^{]*\{/g, (value) =>
			value.replace(/[^\n]/g, " "),
		);
	for (const match of text.matchAll(RAW_CSS)) {
		if (match[1] === "0") continue;
		if (match[0] === "1em" && /\*\s*$/.test(text.slice(0, match.index)))
			continue;
		if (WHOLE_WINDOW.test(match[0])) continue;
		const line = text.slice(0, match.index).split("\n").length;
		findings.push(`${rel(f)}:${line}: raw "${match[0]}"`);
	}
}
function radixArgument(node) {
	if (node.type !== "CallExpression") return undefined;
	const { callee, arguments: args } = node;
	if (callee.type === "Identifier" && callee.name === "parseInt")
		return args[1];
	if (callee.type !== "MemberExpression" || callee.computed) return undefined;
	if (callee.property.name === "toString") return args[0];
	if (callee.property.name === "parseInt" && callee.object.name === "Number")
		return args[1];
	return undefined;
}

function isStandardRadix(node) {
	return (
		node?.type === "Literal" &&
		Number.isInteger(node.value) &&
		node.value >= MIN_RADIX &&
		node.value <= MAX_RADIX
	);
}

function js(f) {
	filesRead++;
	const program = parseScript(read(f), rel(f));
	const exempt = new Set();
	for (const { node } of scriptNodes(program)) {
		if (
			node.type === "VariableDeclarator" &&
			isNamedConstant(node.id) &&
			node.init
		) {
			for (const { node: value } of scriptNodes(node.init)) exempt.add(value);
		}
		const radix = radixArgument(node);
		if (isStandardRadix(radix)) exempt.add(radix);
	}
	for (const { node, parent, path } of scriptNodes(program)) {
		if (
			node.type !== "Literal" ||
			typeof node.value !== "number" ||
			exempt.has(node)
		)
			continue;
		const value =
			parent.type === "UnaryExpression" && parent.operator === "-"
				? -node.value
				: node.value;
		if (!ALLOWED_NUMBERS.has(value))
			rawNumbers.push({
				path: rel(f),
				subject: path + ":" + value,
				message: `${rel(f)}:${node.loc.start.line}: number ${value}`,
			});
	}
}

for (const a of APPS) {
	const S = join(ROOT, "src", a);
	for (const f of walkAppCode(S, (n) => n.endsWith(".css"))) css(f);
	for (const f of walkAppCode(
		S,
		(n) => n !== "render-pages.mjs" && /\.m?js$/.test(n),
	))
		js(f);
}
if (!only) {
	for (const f of ["views", "styles"].flatMap((role) =>
		walk(join(ROOT, "src/shared", role), (n) => n.endsWith(".css")),
	))
		css(f);
	for (const f of walk(join(ROOT, "src/shared"), (n) => /\.m?js$/.test(n)))
		js(f);
	// The test asserts dimensions and limits with the expected values written in the assertion.
	const suites = ["unit/", "table/"];
	for (const dir of ["tests", "scripts"])
		for (const f of walk(
			join(ROOT, dir),
			(n, p) =>
				/\.m?js$/.test(n) &&
				!suites.some((suite) => p.startsWith(join(ROOT, "tests", suite))),
		))
			js(f);
}
checkHeldSourceFindings("magic", rawNumbers, findings);
report("magic", findings, [
	[
		filesRead,
		"stylesheets and scripts",
		"no stylesheet and no script in scope",
	],
]);
