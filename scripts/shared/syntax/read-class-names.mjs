// Read classes from selectors and authored markup without treating comments or arbitrary strings as selectors.
import { listMarkupNodes, parseHtml } from "../../../src/shared/build/html.mjs";
import {
	isExecutableScriptType,
	readInlineScriptBody,
} from "../delivery/markup-evidence.mjs";
import {
	parseScript,
	readMemberName,
	readScriptNodes,
	readString,
} from "./read-program.mjs";

const CSS_COMMENTS_OR_STRINGS =
	/\/\*[\s\S]*?\*\/|"(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*'/g;

const CSS_BOUNDARY =
	/"(?:\\[\s\S]|[^"\\])*"|'(?:\\[\s\S]|[^'\\])*'|\\[\s\S]|[;{}]/g;

const CSS_ATTRIBUTE = /\[(?:"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|[^\]"'])*\]/g;

const CLASS_ATTRIBUTE =
	/^\[\s*class\s*~?=\s*(?:"([^"]*)"|'([^']*)'|([^\]\s]+))/i;

const CSS_ESCAPE =
	/\\(?:([0-9a-fA-F]{1,6})(?:\r\n|[ \t\n\r\f])?|([^\n\r\f]))/gu;

const CSS_NAME_START = /[a-zA-Z_\u0080-\u{10ffff}]/u.source;

const CSS_IDENTIFIER_START = `(?:${CSS_NAME_START}|${CSS_ESCAPE.source})`;

const CSS_IDENTIFIER_CONTINUATION = `(?:${CSS_IDENTIFIER_START}|[0-9-])*`;

const CSS_SELECTOR_TOKEN = new RegExp(
	`\\.((?:${CSS_IDENTIFIER_START}|-(?:-|${CSS_IDENTIFIER_START}))${CSS_IDENTIFIER_CONTINUATION})|${CSS_ESCAPE.source}|"(?:\\\\[\\s\\S]|[^"\\\\])*"|'(?:\\\\[\\s\\S]|[^'\\\\])*'`,
	"gu",
);

const CSS_SELECTOR_AT_RULE = /^@(?:scope|nest)\b|^@supports\s+selector\(/i;

const JAVASCRIPT_EXTENSION = /\.m?js$/;

const HTML_TAG = /<[a-z]/i;

const CLASS_SEPARATOR = /[ \t\n\r\f]+/;

export const TEMPLATE_HOLE = "\0";

const MARKUP_PLACEHOLDER = /\{\{[a-z][\w-]*\}\}/gi;

const UNPROVABLE_REASON = "class value depends on a non-literal expression";

const UNICODE_LAST_CODE_POINT = 0x10ffff;

const UNICODE_FIRST_SURROGATE = 0xd800;

const UNICODE_LAST_SURROGATE = 0xdfff;

const CLASS_LIST_METHODS = new Set([
	"add",
	"remove",
	"toggle",
	"replace",
	"contains",
]);

const ALL_CLASS_ARGUMENTS = new Set(["add", "remove", "replace"]);

function* readClassNames(value, line) {
	for (const name of value.split(CLASS_SEPARATOR))
		if (name && !name.includes(TEMPLATE_HOLE)) yield { name, line };
}

const parseCssName = (value) => {
	return value.replace(CSS_ESCAPE, (_escape, hexadecimal, character) => {
		if (character) return character;

		const codePoint = Number.parseInt(hexadecimal, 16);

		if (codePoint === 0 || codePoint > UNICODE_LAST_CODE_POINT) return "\ufffd";
		if (
			codePoint >= UNICODE_FIRST_SURROGATE &&
			codePoint <= UNICODE_LAST_SURROGATE
		)
			return "\ufffd";

		return String.fromCodePoint(codePoint);
	});
};

const countSourceLine = (text, offset) => {
	return text.slice(0, offset).split("\n").length;
};

function* readClassSelectors(selector, { clean, start }) {
	const outsideAttributes = selector.replace(CSS_ATTRIBUTE, (attribute) =>
		attribute.replace(/[^\n]/g, " "),
	);

	for (const match of outsideAttributes.matchAll(CSS_SELECTOR_TOKEN)) {
		const [, identifier] = match;
		if (!identifier) continue;

		yield {
			name: parseCssName(identifier),
			line: countSourceLine(clean, start + match.index),
		};
	}
	for (const match of selector.matchAll(CSS_ATTRIBUTE)) {
		const attribute = CLASS_ATTRIBUTE.exec(match[0]);
		if (!attribute) continue;

		const [, doubleQuoted, singleQuoted, unquoted] = attribute;

		yield* readClassNames(
			parseCssName(doubleQuoted ?? singleQuoted ?? unquoted),
			countSourceLine(clean, start + match.index),
		);
	}
}

const readClassArguments = (node) => {
	const method = readMemberName(node.callee);

	if (method === "setAttribute" && readString(node.arguments[0]) === "class")
		return node.arguments.slice(1, 2);
	if (
		readMemberName(node.callee.object) !== "classList" ||
		!CLASS_LIST_METHODS.has(method)
	)
		return [];

	return ALL_CLASS_ARGUMENTS.has(method)
		? node.arguments
		: node.arguments.slice(0, 1);
};

function* readScriptClassValue(value, line) {
	yield* readClassNames(value, line);
	if (value.includes(TEMPLATE_HOLE)) yield { line, reason: UNPROVABLE_REASON };
}

export function* readSelectorClassNames(source) {
	const clean = source.replace(CSS_COMMENTS_OR_STRINGS, (value) =>
		value.startsWith("/*") ? value.replace(/[^\n]/g, " ") : value,
	);
	let start = 0;

	for (const { 0: boundary, index } of clean.matchAll(CSS_BOUNDARY)) {
		if (boundary === "{") {
			const selector = clean.slice(start, index);
			const head = selector.trimStart();

			if (!head.startsWith("@") || CSS_SELECTOR_AT_RULE.test(head))
				yield* readClassSelectors(selector, { clean, start });
		}
		if (boundary === "{" || boundary === "}" || boundary === ";")
			start = index + 1;
	}
}

export const readComposedString = (node) => {
	if (node?.type === "TemplateLiteral") return readTemplateString(node);
	if (node?.type !== "BinaryExpression" || node.operator !== "+")
		return readString(node);

	const left = readComposedString(node.left);
	const right = readComposedString(node.right);

	if (left === undefined && right === undefined) return;

	return (left ?? TEMPLATE_HOLE) + (right ?? TEMPLATE_HOLE);
};

const readStringVariants = (node) => {
	if (node?.type === "ConditionalExpression")
		return [
			...readStringVariants(node.consequent),
			...readStringVariants(node.alternate),
		];

	return [readComposedString(node) ?? TEMPLATE_HOLE];
};

const readTemplateString = (node) => {
	let value = node.quasis[0].value.cooked ?? TEMPLATE_HOLE;

	for (const [index, expression] of node.expressions.entries()) {
		const part =
			expression.type === "Literal" && !expression.regex
				? String(expression.value)
				: readComposedString(expression);

		value +=
			(part ?? TEMPLATE_HOLE) +
			(node.quasis[index + 1].value.cooked ?? TEMPLATE_HOLE);
	}

	return value;
};

const readLiteralMarkup = (node) => {
	if (node?.type !== "BinaryExpression" || node.operator !== "+") return;

	const value = readComposedString(node);

	if (value && !value.includes(TEMPLATE_HOLE) && HTML_TAG.test(value))
		return value;
};

function* readScriptClassNames(source, { path, line: startLine }) {
	const program = parseScript(source, path);

	for (const { node, parent } of readScriptNodes(program)) {
		const line = startLine + node.loc.start.line - 1;
		let classValues = [];

		if (
			node.type === "AssignmentExpression" &&
			readMemberName(node.left) === "className"
		)
			classValues = readStringVariants(node.right);
		else if (node.type === "CallExpression")
			classValues = readClassArguments(node).flatMap(readStringVariants);
		for (const value of classValues) yield* readScriptClassValue(value, line);

		const markup =
			node.type === "Literal" || node.type === "TemplateLiteral"
				? readComposedString(node)
				: readLiteralMarkup(node);
		if (markup && HTML_TAG.test(markup) && !readLiteralMarkup(parent))
			yield* readDocumentClassNames(markup, { path, line, isScript: true });
	}
}

function* readDocumentClassNames(source, { path, line, isScript }) {
	for (const node of listMarkupNodes(parseHtml(source))) {
		const value = node.attributes?.class;
		if (value) {
			const classLine = line + node.attributeLocations.class.valueLine - 1;
			if (isScript && value.includes(TEMPLATE_HOLE))
				yield { line: classLine, reason: UNPROVABLE_REASON };
			yield* readClassNames(
				value.replace(MARKUP_PLACEHOLDER, TEMPLATE_HOLE),
				classLine,
			);
		}

		const body = readInlineScriptBody(node);
		const type = body?.type.trim().toLowerCase();

		if (
			body &&
			isExecutableScriptType(type) &&
			!Object.hasOwn(node.parent.attributes, "src") &&
			!body.text.includes(TEMPLATE_HOLE)
		)
			yield* readScriptClassNames(body.text, {
				path: path + (type === "module" ? ".mjs" : ".js"),
				line: line + body.line - 1,
			});
		if (node.type === "text" && node.parent?.name === "style")
			for (const className of readSelectorClassNames(node.text))
				yield {
					...className,
					line: line + (node.line - 1) + (className.line - 1),
				};
	}
}

export const readMarkupClassNames = (source, path) => {
	const context = { path, line: 1, isScript: false };

	return JAVASCRIPT_EXTENSION.test(path)
		? readScriptClassNames(source, context)
		: readDocumentClassNames(source, context);
};
