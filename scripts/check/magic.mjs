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
const ALLOWED_NUMBERS = new Set(["0", "1", "-1", "2"]);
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

function markStructuredNumbers(node, exempt) {
	if (!node) return;
	switch (node.type) {
		case "ObjectExpression":
			for (const property of node.properties) {
				if (property.type !== "Property" || property.computed) continue;
				if (property.key.type === "Literal") exempt.add(property.key);
				markStructuredNumbers(property.value, exempt);
			}
			break;
		case "ArrayExpression":
			for (const element of node.elements)
				markStructuredNumbers(element, exempt);
			break;
		case "MemberExpression":
			if (node.computed && node.property.type === "Literal")
				exempt.add(node.property);
			break;
		case "UnaryExpression":
			if (node.operator === "-" && node.argument.type === "Literal")
				exempt.add(node.argument);
			break;
		case "Literal":
			exempt.add(node);
			break;
		default:
			break;
	}
}

function readNamedNumberDefault(value, name) {
	if (value.type !== "CallExpression" || value.callee.name !== "Number")
		return undefined;
	const input = value.arguments[0];
	if (input?.operator === "??") return input.right;
	if (input?.type !== "CallExpression" || input.callee.name !== "flag")
		return undefined;
	const { length } = input.arguments;
	const flag = input.arguments[length - 2];
	const fallback = input.arguments.at(-1);
	return name && flag?.value === name.toLowerCase().replaceAll("_", "-")
		? fallback
		: undefined;
}

function markConstantArrayNumbers(content, exempt, declarationLine) {
	for (const element of content.elements) {
		// Named records and tuples have structural values. The decimal check did not read hexadecimal notation.
		if (
			(declarationLine !== undefined &&
				element?.loc.start.line === declarationLine) ||
			["ObjectExpression", "ArrayExpression", "MemberExpression"].includes(
				element?.type,
			) ||
			/^0x/i.test(element?.raw ?? "")
		)
			markStructuredNumbers(element, exempt);
	}
}

function markNamedConstantNumbers(node, exempt) {
	const value = node.init;
	const call = value.type === "CallExpression" ? value.callee : undefined;
	const freezes =
		call?.type === "MemberExpression" &&
		!call.computed &&
		call.object.name === "Object" &&
		call.property.name === "freeze";
	const wrapsCollection =
		freezes ||
		(value.type === "NewExpression" &&
			["Map", "Set"].includes(value.callee.name));
	const content = wrapsCollection ? value.arguments[0] : value;
	const constantString =
		call?.type === "MemberExpression" &&
		!call.computed &&
		call.property.name === "repeat" &&
		typeof call.object.value === "string";
	if (constantString) markStructuredNumbers(value.arguments[0], exempt);
	markStructuredNumbers(readNamedNumberDefault(value, node.id.name), exempt);
	if (content?.type === "ArrayExpression" && node.id.type !== "ArrayPattern") {
		markConstantArrayNumbers(
			content,
			exempt,
			wrapsCollection ? node.loc.start.line : undefined,
		);
	} else {
		markStructuredNumbers(content, exempt);
	}
	for (const { node: member, path } of scriptNodes(value)) {
		// A name for the result of a call does not name its arguments.
		if (
			member.loc.start.line === node.loc.start.line &&
			!path.includes(".arguments[")
		)
			exempt.add(member);
	}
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
		)
			markNamedConstantNumbers(node, exempt);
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
		const negative =
			parent.type === "UnaryExpression" && parent.operator === "-";
		const value = negative ? -node.value : node.value;
		const spelling = (negative ? "-" : "") + node.raw;
		if (!ALLOWED_NUMBERS.has(spelling))
			rawNumbers.push({
				path: rel(f),
				subject: path + ":" + value,
				message: `${rel(f)}:${node.loc.start.line}: number ${node.raw.startsWith(".") ? value : spelling}`,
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
