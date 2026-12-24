// Read the custom properties, ids, data attributes and name prefixes that stylesheets, markup and scripts give to elements.
import { readComposedString, TEMPLATE_HOLE } from "./read-class-names.mjs";
import {
	parseScript,
	readMemberName,
	readScriptNodes,
	readString,
} from "./read-program.mjs";

export const HOOK_KIND = Object.freeze({
	customProperty: "custom property",
	id: "id",
	dataAttribute: "data attribute",
	prefix: "name prefix",
});

const JAVASCRIPT_EXTENSION = /\.m?js$/;

const CSS_EXTENSION = /\.css$/;

const MARKUP_PLACEHOLDER = /\{\{[a-z][\w-]*\}\}/gi;

const MARKUP_COMMENT = /<!--[\s\S]*?-->/g;

const STYLE_BLOCK = /<style\b[^>]*>([\s\S]*?)<\/style>/gi;

const CSS_COMMENT = /\/\*[\s\S]*?\*\//g;

const CSS_STRING = /"(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*'/g;

const CSS_RULE_HEAD = /[^{};]*\{/g;

const NAME_TAIL = `[\\w${TEMPLATE_HOLE}-]*`;

const CUSTOM_PROPERTY = new RegExp(
	`(?<![\\w${TEMPLATE_HOLE}-])--[a-zA-Z]${NAME_TAIL}`,
	"g",
);

const ID_ATTRIBUTE = /(?<![\w:-])id\s*=\s*(?:"([^"]*)"|'([^']*)')/g;

const ID_REFERENCE_ATTRIBUTE =
	/(?<![\w:-])(?:aria-labelledby|aria-describedby|aria-controls|aria-owns|for|list)\s*=\s*(?:"([^"]*)"|'([^']*)')/g;

const USE_REFERENCE =
	/<use\b[^>]*?(?<![\w-])(?:xlink:)?href\s*=\s*(?:"#([^"]*)"|'#([^']*)')/g;

const URL_REFERENCE = /url\(\s*["']?#([^)"'\s]*)/g;

const DATA_ATTRIBUTE = /(?<![\w-])data-[a-z][a-z0-9-]*/g;

const SELECTOR_ID = new RegExp(`(?<![\\\\&#-])#([a-zA-Z_]${NAME_TAIL})`, "g");

const ID_CONSTANT = /(?:^|_)ID$/;

const PREFIX_CONSTANT = /(?:^|_)PREFIX$/;

const NAME_PREFIX = /^[a-z0-9]+(?:-[a-z0-9]+)*-$/;

const WHITESPACE = /\s+/;

const CAMEL_BOUNDARY = /([a-z0-9])([A-Z])/g;

const ID_LOOKUP_CALLS = new Set(["getElementById"]);

const SELECTOR_CALLS = new Set([
	"querySelector",
	"querySelectorAll",
	"closest",
	"matches",
	"findElement",
	"findElements",
	"selectElements",
	"readReferenceElement",
	"listReferenceElements",
	"readQuizElement",
	"listQuizElements",
]);

const blankComment = (comment) => comment.replace(/[^\n]/g, " ");

const countLine = (text, offset) => text.slice(0, offset).split("\n").length;

const buildHook = (kind, name, line) => ({ kind, name, line });

function* readReferencedNames(text, { pattern, isList }) {
	for (const match of text.matchAll(pattern)) {
		const value = match[1] ?? match[2];
		const names = isList ? value.split(WHITESPACE) : [value];

		for (const name of names) if (name) yield { name, offset: match.index };
	}
}

function* readTextHooks(text, line) {
	const at = (offset) => line + countLine(text, offset) - 1;

	for (const { 0: name, index } of text.matchAll(CUSTOM_PROPERTY))
		yield buildHook(HOOK_KIND.customProperty, name, at(index));
	for (const { 0: name, index } of text.matchAll(DATA_ATTRIBUTE))
		yield buildHook(HOOK_KIND.dataAttribute, name, at(index));
	for (const [pattern, isList] of [
		[ID_ATTRIBUTE, false],
		[ID_REFERENCE_ATTRIBUTE, true],
		[USE_REFERENCE, false],
		[URL_REFERENCE, false],
	])
		for (const { name, offset } of readReferencedNames(text, {
			pattern,
			isList,
		}))
			yield buildHook(HOOK_KIND.id, name, at(offset));
}

const readCalleeName = (callee) =>
	callee.type === "Identifier" ? callee.name : readMemberName(callee);

const isConcatenation = (node) =>
	node?.type === "BinaryExpression" && node.operator === "+";

const readDatasetName = (node) => {
	if (readMemberName(node.object) !== "dataset") return;
	const key = readMemberName(node);

	return typeof key === "string"
		? `data-${key.replace(CAMEL_BOUNDARY, "$1-$2").toLowerCase()}`
		: undefined;
};

function* readConstantHooks(node, line) {
	const name = node.id.name;
	const value = readString(node.init);

	if (typeof value !== "string") return;
	if (ID_CONSTANT.test(name))
		yield { ...buildHook(HOOK_KIND.id, value, line), constant: name };
	if (PREFIX_CONSTANT.test(name) && NAME_PREFIX.test(value))
		yield { ...buildHook(HOOK_KIND.prefix, value, line), constant: name };
}

function* listDistinct(hooks) {
	const seen = new Set();

	for (const hook of hooks) {
		const key = `${hook.kind}\t${hook.name}\t${hook.line}`;

		if (seen.has(key)) continue;
		seen.add(key);
		yield hook;
	}
}

export function* readSelectorIds(selector, line) {
	const at = (offset) => line + countLine(selector, offset) - 1;

	for (const match of selector
		.replace(CSS_STRING, blankComment)
		.matchAll(SELECTOR_ID))
		yield buildHook(HOOK_KIND.id, match[1], at(match.index));
}

function* readStyleHooks(source, line = 1) {
	const text = source.replace(CSS_COMMENT, blankComment);

	yield* readTextHooks(text, line);
	for (const { 0: head, index } of text.matchAll(CSS_RULE_HEAD))
		yield* readSelectorIds(head, line + countLine(text, index) - 1);
}

function* readMarkupHooks(source) {
	const text = source
		.replace(MARKUP_COMMENT, blankComment)
		.replace(MARKUP_PLACEHOLDER, TEMPLATE_HOLE);

	yield* readTextHooks(text, 1);
	for (const match of text.matchAll(STYLE_BLOCK))
		yield* readSelectorIds(
			match[1].replace(CSS_COMMENT, blankComment),
			countLine(text, match.index + match[0].indexOf(match[1])),
		);
}

export const readSelectorCall = (node, readArgument = readString) => {
	const callee = readCalleeName(node.callee);
	const byId = ID_LOOKUP_CALLS.has(callee);
	if (!(byId || SELECTOR_CALLS.has(callee))) return;
	const value = readArgument(node.arguments[0]);
	if (value) return { value, byId };
};

function* readCallHooks(node, line) {
	const call = readSelectorCall(node, readComposedString);
	if (!call) return;
	if (call.byId) yield buildHook(HOOK_KIND.id, call.value, line);
	else yield* readSelectorIds(call.value, line);
}

function* readScriptHooks(source, path) {
	const program = parseScript(source, path);

	for (const { node, parent } of readScriptNodes(program)) {
		const line = node.loc.start.line;

		// A string joined to others is read whole, so its fragment never stands as a name of its own.
		if (
			(node.type === "Literal" && !isConcatenation(parent)) ||
			node.type === "TemplateLiteral" ||
			(isConcatenation(node) && !isConcatenation(parent))
		) {
			const value = readComposedString(node);

			if (value) yield* readTextHooks(value, line);
		}
		if (node.type === "MemberExpression") {
			const name = readDatasetName(node);

			if (name) yield buildHook(HOOK_KIND.dataAttribute, name, line);
		}
		if (node.type === "CallExpression") yield* readCallHooks(node, line);
		if (node.type === "VariableDeclarator" && node.id.type === "Identifier")
			yield* readConstantHooks(node, line);
	}
}

export const readHookNames = (source, path) => {
	const readHooksByKind = () => {
		if (JAVASCRIPT_EXTENSION.test(path)) {
			return readScriptHooks(source, path);
		}
		if (CSS_EXTENSION.test(path)) {
			return readStyleHooks(source);
		}
		return readMarkupHooks(source);
	};
	return listDistinct(readHooksByKind());
};
