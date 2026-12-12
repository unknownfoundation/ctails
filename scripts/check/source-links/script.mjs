// Read JavaScript string markup without running any page code. Mark an unevaluated expression so equal href and
// label expressions can be recognised, and preserve the location of each anchor in the raw script.
import { parse } from "../html.mjs";
import { anchorsIn } from "./judge.mjs";

const ANCHOR = /<a(?=\s|>)(?:(?!<\/a>|<a(?=\s|>))[\s\S])*?<\/a>/gi;
const ESCAPED_QUOTE = /\\(["'\x60])/g;
const EXPRESSION = /\$\{([^{}]+)\}/g;
const STRING_LITERAL = /^(["'])([^"'\n]*)\1$/;
const CONCATENATED = /(["'])\s*\+\s*([^\n]+?)\s*\+\s*\1/g;
const STRING_CONSTANT =
	/\bconst\s+(\w+)\s*=\s*(['"])(.*?)\2(?=\s*(?:[;,]|$))/gm;
const HTML_COMMENT = /<!--[\s\S]*?-->/g;
const INLINE_SCRIPT = /<script\b[^>]*>([\s\S]*?)<\/script>/gi;
const COMMENT = /\/\*[\s\S]*?\*\/|^[ \t]*\/\/[^\n]*/gm;
const ANCHOR_CREATION =
	/(?:const|let|var)\s+(\w+)\s*=\s*(?:[\w.]+\.)?(?:createElement|playElement|make)\(\s*(['"])a\2/g;
const ASSIGNED_PROPERTY =
	/(?:^|,)\s*(href|target|rel|className|textContent|innerText)\s*:\s*([^,}]+)/g;
const LINE_END = /\n/g;

function lineAt(text, index) {
	return 1 + [...text.slice(0, index).matchAll(LINE_END)].length;
}

function expressionValue(expression, constants) {
	const trimmed = expression.trim();
	const literal = STRING_LITERAL.exec(trimmed);
	if (literal) return literal[2];
	return constants.get(trimmed) ?? "⟦" + trimmed + "⟧";
}

function scriptMarkup(text, constants) {
	return text
		.replace(ESCAPED_QUOTE, "$1")
		.replace(EXPRESSION, (_, expression) =>
			expressionValue(expression, constants),
		)
		.replace(CONCATENATED, (_, _quote, expression) =>
			expressionValue(expression, constants),
		);
}

function attributeWrites(text, name, constants) {
	const attr = "href|target|rel|className|textContent|innerText";
	const property = new RegExp(
		"\\b" + name + "\\.(" + attr + ")\\s*=\\s*([^;\\n]+)",
		"g",
	);
	const setter = new RegExp(
		"\\b" +
			name +
			'\\.setAttribute\\(\\s*(["\x27])(href|target|rel|class)\\1\\s*,\\s*([^;\\n]+?)\\)\\s*;?',
		"g",
	);
	const assign = new RegExp(
		"\\bObject\\.assign\\(\\s*" + name + "\\s*,\\s*\\{([^}]*)\\}",
		"g",
	);
	const writes = [...text.matchAll(property)]
		.map((match) => [match[1], match[2], match.index])
		.concat(
			[...text.matchAll(setter)].map((match) => {
				const [, , key, value] = match;
				return [key, value, match.index];
			}),
		);
	for (const assignment of text.matchAll(assign)) {
		for (const match of assignment[1].matchAll(ASSIGNED_PROPERTY)) {
			writes.push([
				match[1],
				match[2],
				assignment.index + assignment[0].indexOf("{") + match.index + 1,
			]);
		}
	}
	return Object.fromEntries(
		writes
			.sort((before, after) => before[2] - after[2])
			.map(([key, value, index]) => [
				key === "className" ? "class" : key,
				{ value: expressionValue(value, constants), index },
			]),
	);
}

export function scriptAnchors(source, firstLine = 1) {
	const text = source.replace(COMMENT, (comment) =>
		comment.replace(/[^\n]/g, " "),
	);
	const constants = new Map();
	for (const [, name, , value] of text.matchAll(STRING_CONSTANT)) {
		constants.set(
			name,
			constants.has(name) && constants.get(name) !== value ? null : value,
		);
	}
	const anchors = [...text.matchAll(ANCHOR)].flatMap((match) => {
		const line = firstLine + lineAt(text, match.index) - 1;
		return anchorsIn(parse(scriptMarkup(match[0], constants))).map(
			(anchor) => ({ ...anchor, line, context: "script anchor" }),
		);
	});
	const creations = [...text.matchAll(ANCHOR_CREATION)];
	for (const [index, match] of creations.entries()) {
		const sameName = creations
			.slice(index + 1)
			.find((next) => next[1] === match[1]);
		const writes = attributeWrites(
			text.slice(match.index, sameName?.index),
			match[1],
			constants,
		);
		if (!writes.href) continue;
		const attributes = Object.fromEntries(
			Object.entries(writes).map(([key, write]) => [key, write.value]),
		);
		const content = attributes.textContent ?? attributes.innerText ?? "";
		const line = firstLine + lineAt(text, match.index + writes.href.index) - 1;
		anchors.push({
			attributes,
			children: [{ type: "text", text: content }],
			line,
		});
	}
	return anchors;
}

export function inlineScriptAnchors(html) {
	const withScripts = html.replace(HTML_COMMENT, (comment) =>
		comment.replace(/[^\n]/g, " "),
	);
	return [...withScripts.matchAll(INLINE_SCRIPT)].flatMap((match) =>
		scriptAnchors(
			match[1],
			lineAt(html, match.index + match[0].indexOf(">") + 1),
		),
	);
}
