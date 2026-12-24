// Unevaluated string slots retain their identity and location without executing page code.
import { parseExpressionAt, tokenizer, tokTypes } from "acorn";
import { parseHtml } from "../../../src/shared/build/html.mjs";
import { parseLexemes } from "../../shared/syntax/read-lexemes.mjs";
import { readString } from "../../shared/syntax/read-program.mjs";
import { readAnchors } from "./check-source-link-rules.mjs";

const ANCHOR = /<a(?=\s|>)(?:(?!<\/a>|<a(?=\s|>))[\s\S])*?<\/a>/gi;
const ESCAPED_QUOTE = /\\(["'\x60])/g;
const EXPRESSION = /\$\{([^{}]+)\}/g;
const STRING_LITERAL = /^(["'])([^"'\n]*)\1$/;
const CONCATENATED = /(["'])\s*\+\s*([^\n]+?)\s*\+\s*\1/g;
const STRING_CONSTANT =
	/\bconst\s+(\w+)\s*=\s*(['"])(.*?)\2(?=\s*(?:[;,]|$))/gm;
const HTML_COMMENT = /<!--[\s\S]*?-->/g;
const INLINE_SCRIPT = /<script\b[^>]*>([\s\S]*?)<\/script>/gi;
const ANCHOR_CREATION =
	/(?:const|let|var)\s+(\w+)\s*=\s*(?:[\w.]+\.)?(?:createElement|buildTableElement|make)\(\s*(['"])[Aa]\2/g;
const ANCHOR_PROPERTIES = [
	"href",
	"target",
	"rel",
	"className",
	"textContent",
	"innerText",
];
const LINE_END = /\n/g;

const resolveLineNumber = (text, index) => {
	return 1 + [...text.slice(0, index).matchAll(LINE_END)].length;
};

const resolveExpressionValue = (expression, constants) => {
	const trimmed = expression.trim();
	const literal = STRING_LITERAL.exec(trimmed);

	if (literal) return literal[2];

	return constants.get(trimmed) ?? "⟦" + trimmed + "⟧";
};

const readScriptMarkup = (text, constants) => {
	return text
		.replace(ESCAPED_QUOTE, "$1")
		.replace(EXPRESSION, (_, expression) =>
			resolveExpressionValue(expression, constants),
		)
		.replace(CONCATENATED, (_, _quote, expression) =>
			resolveExpressionValue(expression, constants),
		);
};

/** @param {string} source */
const readScriptWithoutComments = (source) => {
	const pieces = [];
	let previous = 0;

	parseLexemes(source, (comment = "", _line = 1, start = 0) => {
		pieces.push(source.slice(previous, start), comment.replace(/[^\n]/g, " "));
		previous = start + comment.length;
	});
	pieces.push(source.slice(previous));

	return pieces.join("");
};

/** @param {string} source */
const readCodeStarts = (source) => {
	const starts = new Set();

	for (const token of tokenizer(source, { ecmaVersion: "latest" })) {
		if (token.type === tokTypes.name || token.type.keyword)
			starts.add(token.start);
	}

	return starts;
};

/** @typedef {[key: string, value: string, index: number]} AttributeWrite */

/**
 * @param {string} text
 * @param {number} objectStart
 * @param {Map<string, string | null>} constants
 * @returns {Generator<AttributeWrite>}
 */
function* readAssignedMembers(text, objectStart, constants) {
	const expression = parseExpressionAt(text, objectStart, {
		ecmaVersion: "latest",
		allowAwaitOutsideFunction: true,
		allowSuperOutsideMethod: true,
	});
	const object =
		expression.type === "SequenceExpression"
			? expression.expressions[0]
			: expression;

	if (object?.type !== "ObjectExpression") return;
	for (const member of object.properties) {
		if (member.type !== "Property" || member.kind !== "init") continue;
		const key =
			!member.computed && member.key.type === "Identifier"
				? member.key.name
				: readString(member.key);
		if (typeof key !== "string" || !ANCHOR_PROPERTIES.includes(key)) continue;
		const value =
			readString(member.value) ??
			resolveExpressionValue(
				text.slice(member.value.start, member.value.end),
				constants,
			);
		yield [key, value, member.start];
	}
}

/**
 * @param {string} source
 * @param {string} name
 * @param {Map<string, string | null>} constants
 * @param {Set<number>} codeStarts
 * @param {number} start
 * @param {number} [end]
 */
const readAttributeWrites = (
	source,
	name,
	{ constants, codeStarts, start, end },
) => {
	const text = source.slice(start, end);
	const property = new RegExp(
		"\\b" +
			name +
			"\\.(" +
			ANCHOR_PROPERTIES.join("|") +
			// biome-ignore lint/security/noSecrets: Pattern fragment for public browser property assignments.
			")\\s*=\\s*([^;\\n]+)",
		"g",
	);
	const setter = new RegExp(
		"\\b" +
			name +
			// biome-ignore lint/security/noSecrets: Pattern fragment for public browser attribute assignments.
			'\\.setAttribute\\(\\s*(["\x27])(?i:(href|target|rel|class))\\1\\s*,\\s*([^;\\n]+?)\\)\\s*;?',
		"g",
	);
	const assign = new RegExp(
		"\\bObject\\.assign\\(\\s*" + name + "\\s*,\\s*(?=\\{)",
		"g",
	);
	/** @type {AttributeWrite[]} */
	const writes = [];

	for (const { 1: key, 2: value, index } of text.matchAll(property)) {
		if (index !== undefined && codeStarts.has(start + index))
			writes.push([key, resolveExpressionValue(value, constants), index]);
	}
	for (const match of text.matchAll(setter)) {
		const [, , key, value] = match;
		const { index } = match;
		if (index !== undefined && codeStarts.has(start + index))
			writes.push([
				key.toLowerCase(),
				resolveExpressionValue(value, constants),
				index,
			]);
	}
	for (const assignment of text.matchAll(assign)) {
		const { index: assignmentStart } = assignment;
		if (
			assignmentStart === undefined ||
			!codeStarts.has(start + assignmentStart)
		)
			continue;
		const objectStart = start + assignmentStart + assignment[0].length;
		for (const [key, value, index] of readAssignedMembers(
			source,
			objectStart,
			constants,
		))
			if (end === undefined || index < end)
				writes.push([key, value, index - start]);
	}

	return new Map(
		writes
			.sort((before, after) => before[2] - after[2])
			.map(([key, value, index]) => [
				key === "className" ? "class" : key,
				{ value, index },
			]),
	);
};

export const readScriptAnchors = (source, firstLine = 1) => {
	const text = readScriptWithoutComments(source);
	const constants = new Map();

	for (const [, name, , value] of text.matchAll(STRING_CONSTANT)) {
		constants.set(
			name,
			constants.has(name) && constants.get(name) !== value ? null : value,
		);
	}

	const anchors = [...text.matchAll(ANCHOR)].flatMap((match) => {
		const line = firstLine + resolveLineNumber(text, match.index) - 1;

		return readAnchors(parseHtml(readScriptMarkup(match[0], constants))).map(
			(anchor) => ({ ...anchor, line, context: "script anchor" }),
		);
	});
	const creations = [...text.matchAll(ANCHOR_CREATION)];

	if (!creations.length) return anchors;

	const codeStarts = readCodeStarts(text);
	const liveCreations = creations.flatMap(({ 1: name, index }) =>
		index !== undefined && codeStarts.has(index)
			? [{ name, start: index }]
			: [],
	);

	for (const [index, { name, start }] of liveCreations.entries()) {
		const sameName = liveCreations
			.slice(index + 1)
			.find((next) => next.name === name);
		const writes = readAttributeWrites(text, name, {
			constants,
			codeStarts,
			start,
			end: sameName?.start,
		});
		const destination = writes.get("href");
		if (!destination) continue;
		const attributes = Object.fromEntries(
			Array.from(writes, ([key, write]) => [key, write.value]),
		);
		const content =
			writes.get("textContent")?.value ?? writes.get("innerText")?.value ?? "";
		const line =
			firstLine + resolveLineNumber(text, start + destination.index) - 1;
		anchors.push({
			attributes,
			children: [{ type: "text", text: content }],
			line,
		});
	}

	return anchors;
};

export const readInlineScriptAnchors = (html) => {
	const withScripts = html.replace(HTML_COMMENT, (comment) =>
		comment.replace(/[^\n]/g, " "),
	);

	return [...withScripts.matchAll(INLINE_SCRIPT)].flatMap((match) =>
		readScriptAnchors(
			match[1],
			resolveLineNumber(html, match.index + match[0].indexOf(">") + 1),
		),
	);
};
