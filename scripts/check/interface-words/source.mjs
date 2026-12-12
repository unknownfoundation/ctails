// Find literal letters that go to DOM sinks, text or reader attributes in markup, and CSS generated content.
// This reads local declarations and value branches. Function results, imported values and computed property names
// require the browser check. Technical identifiers in selectors and in the other markup attributes are outside the rule.
import { isCode, parse, walk } from "../html.mjs";
import { decodedCss, decodedLiteral, lexemes } from "./lexemes.mjs";

const LETTER = /\p{L}/u;
const TAG =
	/^\s*(?:\0\d+\0\s*)*<(?:\/?(?:[a-z][a-z\d-]*(?=[\s/>\0])|\0)|!--|!doctype)/i;
const SLOT = /\0\d+\0/g;
const TAG_SLOT = /(<\/?)\0\d+\0/g;
const ATTRIBUTE_FRAGMENT = /^\s*[a-z][\w-]*=["']/i;
const ATTRIBUTES = new Set(["aria-label", "title", "alt", "placeholder"]);
const PROPERTIES = new Set([
	"textContent",
	"innerText",
	"outerText",
	"nodeValue",
	"innerHTML",
	"outerHTML",
	"ariaLabel",
	"title",
	"alt",
	"placeholder",
]);
const SETTERS = new Map([
	["createTextNode", 0],
	["insertAdjacentText", 1],
	["insertAdjacentHTML", 1],
	["append", -1],
	["prepend", -1],
	["replaceChildren", -1],
	["before", -1],
	["after", -1],
	["replaceWith", -1],
]);
const ASSIGN = new Set(["=", "+=", "??=", "||=", "&&="]);
const CSS_CONTENT =
	/(?:^|[;{])\s*content\s*:\s*((?:[^;}"']|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')*)/gi;
const CSS_STRING = /"((?:\\.|[^"\\])*)"|'((?:\\.|[^'\\])*)'/g;
const CSS_ATTR = /\battr\(\s*([\w-]+)/g;
const CSS_URL = /\burl\([^)]*\)/gi;
const CSS_COMMENT = /\/\*[\s\S]*?\*\//g;
const PROPERTY = /^[\w$]+$/;
const DRAWING_SLOT = /\{\{\w+\}\}/g;
const markupValue = (target) =>
	target === "innerHTML" ||
	target === "outerHTML" ||
	target === "insertAdjacentHTML";

function argumentsOf(tokens) {
	const groups = [[]];
	for (const token of tokens) {
		if (token.kind === "code" && token.value === ",") groups.push([]);
		else groups.at(-1).push(token);
	}
	return groups;
}

function valueEnd(tokens, start) {
	let end = start;
	while (
		end < tokens.length &&
		!(tokens[end].kind === "code" && [";", ","].includes(tokens[end].value))
	) {
		if (
			end > start &&
			tokens[end].line > tokens[end - 1].line &&
			!/[=+?:|&.,]/.test(tokens[end - 1].value.at(-1) ?? "") &&
			!/^[+?.:|&]/.test(tokens[end].value)
		)
			break;
		end++;
	}
	return tokens.slice(start, end);
}

function memberAt(tokens, index) {
	const token = tokens[index];
	if (
		token.kind === "group" &&
		token.value === "[" &&
		token.children.length === 1
	) {
		const [property] = token.children;
		return property.kind === "text" && !property.slots.length
			? property.value
			: undefined;
	}
	return [".", "?."].includes(tokens[index - 1]?.value)
		? token.value
		: undefined;
}

function siteCss(text) {
	return text.replace(CSS_COMMENT, (comment) => comment.replace(/[^\n]/g, " "));
}

export function contentAttributes(styles) {
	const attributes = new Set(ATTRIBUTES);
	for (const text of styles)
		for (const [, value] of siteCss(text).matchAll(CSS_CONTENT)) {
			for (const [, name] of value.matchAll(CSS_ATTR)) attributes.add(name);
		}
	return attributes;
}

export function findSourceWords(file, source, attributes) {
	const findings = new Set();

	function finding(target, value, line) {
		const text = value.replace(SLOT, " ").replace(/\s+/g, " ").trim();
		if (LETTER.test(text))
			findings.add(`${file}:${line}: ${target} ${JSON.stringify(text)}`);
	}

	function style(text, line) {
		for (const match of siteCss(text).matchAll(CSS_CONTENT)) {
			const value = match[1].replace(CSS_URL, "");
			const at = line + text.slice(0, match.index).split("\n").length - 1;
			for (const [, double, single] of value.matchAll(CSS_STRING))
				finding("CSS content", decodedCss(double ?? single), at);
		}
	}

	function markup(text, base, slots, bindings) {
		text = text.replace(TAG_SLOT, "$1interface-slot");
		// A template can continue an opening tag assembled by an earlier string.
		if (ATTRIBUTE_FRAGMENT.test(text))
			text = "<interface-slot " + text + (text.includes(">") ? "" : ">");
		function read(value, target, line) {
			finding(target, value, line);
			for (const { mark, tokens } of slots)
				if (value.includes(mark)) inspectValue(tokens, target, bindings);
		}

		for (const node of walk(parse(text))) {
			const line = base + node.line - 1;
			if (node.type === "text") {
				if (node.parent.name === "style") style(node.text, line);
				else if (
					node.parent.name === "script" &&
					!node.parent.attributes.type?.includes("json")
				)
					script(lexemes(node.text), bindings);
				else if (!isCode(node)) read(node.text, "markup text", line);
				continue;
			}
			for (const [name, value] of Object.entries(node.attributes)) {
				if (
					attributes.has(name) ||
					(name === "content" &&
						node.name === "meta" &&
						/^(?:(?:og|twitter):)?(?:title|description)$/i.test(
							node.attributes.property ?? node.attributes.name ?? "",
						))
				) {
					read(value, name, line);
				}
				if (name === "style") style(value, line);
			}
		}
	}

	function literal(token, target, bindings, isMarkup) {
		const value = decodedLiteral(token.value);
		if (isMarkup && (TAG.test(value) || ATTRIBUTE_FRAGMENT.test(value)))
			markup(value, token.line, token.slots, bindings);
		else {
			finding(target, value, token.line);
			for (const { tokens } of token.slots)
				inspectValue(tokens, target, bindings);
		}
	}

	function inspectValue(tokens, target, bindings, seen = new Set()) {
		// The condition decides which value is used, but the condition itself supplies no text.
		const question = tokens.findIndex(
			(token) => token.kind === "code" && token.value === "?",
		);
		if (question >= 0) {
			inspectValue(tokens.slice(question + 1), target, bindings, seen);
			return;
		}
		if (
			markupValue(target) &&
			tokens.some((token) => token.kind === "text" && TAG.test(token.value)) &&
			tokens.some((token) => token.kind === "code" && token.value === "+")
		) {
			const parts = [[]];
			for (const token of tokens) {
				if (token.kind === "code" && token.value === "+") parts.push([]);
				else parts.at(-1).push(token);
			}
			const slots = [];
			const text = parts
				.map((part) => {
					if (
						part.length === 1 &&
						part[0].kind === "text" &&
						!part[0].slots.length
					)
						return decodedLiteral(part[0].value);
					const mark = "\0" + slots.length + "\0";
					slots.push({ mark, tokens: part });
					return mark;
				})
				.join("");
			markup(text, tokens[0].line, slots, bindings);
			return;
		}
		for (const [index, token] of tokens.entries()) {
			const previous = tokens[index - 1];
			const next = tokens[index + 1];
			if (token.kind === "text") {
				literal(
					token,
					target,
					bindings,
					markupValue(target) || target === "markup text",
				);
			} else if (
				token.kind === "group" &&
				token.value === "(" &&
				(!previous ||
					(previous.kind === "code" &&
						["+", ":", "??", "||", "&&"].includes(previous.value)))
			) {
				inspectValue(token.children, target, bindings, seen);
			} else if (
				token.kind === "code" &&
				PROPERTY.test(token.value) &&
				!seen.has(token.value) &&
				![".", "?."].includes(previous?.value) &&
				![".", "?.", "(", "["].includes(next?.value)
			) {
				const value = bindings.get(token.value);
				if (value)
					inspectValue(
						value,
						target,
						bindings,
						new Set([...seen, token.value]),
					);
			}
		}
	}

	function script(tokens, inherited = new Map()) {
		const bindings = new Map(inherited);
		for (const [index, token] of tokens.entries()) {
			if (
				["const", "let", "var"].includes(token.value) &&
				tokens[index + 2]?.value === "="
			) {
				const name = tokens[index + 1];
				const initializer = tokens.slice(index + 2);
				bindings.set(name.value, valueEnd(initializer, 1));
			}
			if (token.kind === "text") {
				const value = decodedLiteral(token.value);
				if (TAG.test(value) || ATTRIBUTE_FRAGMENT.test(value))
					markup(value, token.line, token.slots, bindings);
				for (const slot of token.slots) script(slot.tokens, bindings);
			}
			const member = memberAt(tokens, index);
			const following = tokens[index + 1];
			if (
				(PROPERTIES.has(member) || attributes.has(member)) &&
				ASSIGN.has(following?.value)
			) {
				inspectValue(valueEnd(tokens, index + 2), member, bindings);
			}
			if (
				following?.kind === "group" &&
				following.value === "(" &&
				(SETTERS.has(member) || member === "setAttribute")
			) {
				const args = argumentsOf(following.children);
				if (member === "setAttribute") {
					const [name] = args[0];
					if (
						name?.kind === "text" &&
						attributes.has(decodedLiteral(name.value))
					) {
						inspectValue(args[1] ?? [], decodedLiteral(name.value), bindings);
					}
				} else {
					const argument = SETTERS.get(member);
					for (const value of argument < 0 ? args : [args[argument] ?? []])
						inspectValue(value, member, bindings);
				}
			}
			if (token.kind === "group") script(token.children, bindings);
		}
	}

	if (file.endsWith(".css")) style(source, 1);
	else if (/\.(?:html|svg)$/.test(file)) {
		const text = file.endsWith(".svg")
			? source.replace(DRAWING_SLOT, "")
			: source;
		markup(text, 1, [], new Map());
	} else script(lexemes(source));
	return [...findings];
}
