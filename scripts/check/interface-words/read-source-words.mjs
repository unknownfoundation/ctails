// Static evidence holds literal reader text. Dynamic results need a browser observation.
import { parseHtml, listMarkupNodes } from "../../../src/shared/build/html.mjs";
import {
	isCode,
	readNonJsonInlineScriptBody,
} from "../../shared/delivery/markup-evidence.mjs";
import {
	parseCssValue,
	parseLiteralValue,
	parseLexemes,
} from "../../shared/syntax/read-lexemes.mjs";

const EXPRESSION_TAIL_OPERATOR = /[=+?:|&.,]/;

const EXPRESSION_CONTINUATION_OPERATOR = /^[+?.:|&]/;

const LOCALIZED_META_FIELD = /^(?:(?:og|twitter):)?(?:title|description)$/i;

const MARKUP_EXTENSION = /\.(?:html|svg)$/;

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

const REFLECTED_ATTRIBUTES = new Map([
	...[
		"accessKey",
		"dir",
		"enterKeyHint",
		"id",
		"inputMode",
		"lang",
		"role",
		"slot",
	].map(
		/** @returns {[string, string]} */
		(property) => [property, property.toLowerCase()],
	),
	["className", "class"],
]);

const ELEMENT_PROPERTIES = new Map([
	[
		"button",
		new Set([
			"formAction",
			"formEnctype",
			"formMethod",
			"formTarget",
			"name",
			"type",
			"value",
		]),
	],
	["input", new Set(["name", "src", "type"])],
	["link", new Set(["href", "media", "rel", "type"])],
	["script", new Set(["src", "type"])],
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

const ASSIGNMENT_OPERATORS = new Set(["=", "+=", "??=", "||=", "&&="]);

const CSS_CONTENT =
	/(?:^|[;{])\s*content\s*:\s*((?:[^;}"']|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*')*)/gi;

const CSS_STRING = /"((?:\\.|[^"\\])*)"|'((?:\\.|[^'\\])*)'/g;

const CSS_ATTRIBUTE_CALL = /\battr\(\s*([\w-]+)/g;

const CSS_URL = /\burl\([^)]*\)/gi;

const CSS_COMMENT = /\/\*[\s\S]*?\*\//g;

const PROPERTY = /^[\w$]+$/;

const DRAWING_SLOT = /\{\{\w+\}\}/g;

const isMarkupValue = (target) =>
	target === "innerHTML" ||
	target === "outerHTML" ||
	target === "insertAdjacentHTML";

const parseArguments = (tokens) => {
	const groups = [[]];

	for (const token of tokens) {
		if (token.kind === "code" && token.value === ",") groups.push([]);
		else groups.at(-1).push(token);
	}

	return groups;
};

const resolveValueEnd = (tokens, start) => {
	let end = start;

	while (
		end < tokens.length &&
		!(tokens[end].kind === "code" && [";", ","].includes(tokens[end].value))
	) {
		if (
			end > start &&
			tokens[end].line > tokens[end - 1].line &&
			!EXPRESSION_TAIL_OPERATOR.test(tokens[end - 1].value.at(-1) ?? "") &&
			!EXPRESSION_CONTINUATION_OPERATOR.test(tokens[end].value)
		)
			break;
		end++;
	}

	return tokens.slice(start, end);
};

/**
 * @param {ReturnType<typeof parseLexemes>} tokens
 * @param {number} start
 * @returns {Map<string, ReturnType<typeof parseLexemes>>}
 */
const readDeclarationBindings = (tokens, start) => {
	const declarations = new Map();
	let index = start;

	while (index < tokens.length) {
		const name = tokens[index];
		const assignment = tokens[index + 1];
		index++;
		if (assignment?.kind === "code" && assignment.value === "=") {
			const initializer = resolveValueEnd(tokens, index + 1);
			if (name.kind === "code" && PROPERTY.test(name.value))
				declarations.set(name.value, initializer);
			index += 1 + initializer.length;
		}
		const separator = tokens[index];
		if (separator?.kind !== "code" || separator.value !== ",") break;
		index++;
	}

	return declarations;
};

const readMemberAt = (tokens, index) => {
	const token = tokens[index];

	if (
		token.kind === "group" &&
		token.value === "[" &&
		token.children.length === 1
	) {
		const [property] = token.children;

		return property.kind === "text" && !property.slots.length
			? { name: property.value, receiver: tokens[index - 1]?.value }
			: undefined;
	}

	return [".", "?."].includes(tokens[index - 1]?.value)
		? { name: token.value, receiver: tokens[index - 2]?.value }
		: undefined;
};

/** @param {ReturnType<typeof parseLexemes> | undefined} initializer */
const readCreatedTag = (initializer) => {
	const [receiver, access, method, call] = initializer ?? [];

	if (
		receiver?.kind !== "code" ||
		access?.value !== "." ||
		method?.value !== "createElement" ||
		call?.kind !== "group" ||
		call.value !== "("
	)
		return;

	const [tag] = call.children;

	if (tag?.kind === "text" && !tag.slots.length)
		return parseLiteralValue(tag.value).toLowerCase();
};

/**
 * @param {string | undefined} property
 * @param {ReadonlySet<string>} attributes
 * @param {ReturnType<typeof parseLexemes> | undefined} initializer
 */
const findReaderProperty = (property, attributes, initializer) => {
	if (property === undefined) return;
	if (PROPERTIES.has(property)) return property;

	const reflected = REFLECTED_ATTRIBUTES.get(property);

	if (reflected !== undefined && attributes.has(reflected)) return property;

	const tag = readCreatedTag(initializer);

	if (
		tag &&
		ELEMENT_PROPERTIES.get(tag)?.has(property) &&
		attributes.has(property.toLowerCase())
	)
		return property;
};

const resolveUncommentedCss = (text) => {
	return text.replace(CSS_COMMENT, (comment) => comment.replace(/[^\n]/g, " "));
};

const checkStylesheet = (text, line, finding) => {
	for (const match of resolveUncommentedCss(text).matchAll(CSS_CONTENT)) {
		const value = match[1].replace(CSS_URL, "");
		const at = line + text.slice(0, match.index).split("\n").length - 1;
		for (const [, double, single] of value.matchAll(CSS_STRING))
			finding("CSS content", parseCssValue(double ?? single), at);
	}
};

const isReaderAttribute = (node, name, attributes) => {
	if (attributes.has(name)) return true;

	return (
		name === "content" &&
		node.name === "meta" &&
		LOCALIZED_META_FIELD.test(
			node.attributes.property ?? node.attributes.name ?? "",
		)
	);
};

const checkMarkupNode = (
	node,
	line,
	{ attributes, markupChecks: { checkStyle, checkScript, read } },
) => {
	if (node.type === "text") {
		const body = readNonJsonInlineScriptBody(node);

		if (node.parent.name === "style") checkStyle(node.text, line);
		else if (body) checkScript(body.text);
		else if (!isCode(node)) read(node.text, "markup text", line);

		return;
	}
	for (const [name, value] of Object.entries(node.attributes)) {
		if (isReaderAttribute(node, name, attributes)) read(value, name, line);
		if (name === "style") checkStyle(value, line);
	}
};

const checkMarkup = (text, base, { attributes, checkers }) => {
	let markupText = text.replace(TAG_SLOT, "$1interface-slot");
	// An interpolated template can complete an opening tag from another string fragment.
	if (ATTRIBUTE_FRAGMENT.test(markupText))
		markupText = `<interface-slot ${markupText}${markupText.includes(">") ? "" : ">"}`;
	for (const node of listMarkupNodes(parseHtml(markupText)))
		checkMarkupNode(node, base + node.line - 1, {
			attributes,
			markupChecks: checkers,
		});
};

const isJoinedMarkup = (tokens, target) => {
	return (
		isMarkupValue(target) &&
		tokens.some((token) => token.kind === "text" && TAG.test(token.value)) &&
		tokens.some((token) => token.kind === "code" && token.value === "+")
	);
};

const readJoinedMarkup = (tokens) => {
	const parts = [[]];

	for (const token of tokens) {
		if (token.kind === "code" && token.value === "+") parts.push([]);
		else parts.at(-1).push(token);
	}

	const slots = [];
	const text = parts
		.map((part) => {
			if (part.length === 1 && part[0].kind === "text" && !part[0].slots.length)
				return parseLiteralValue(part[0].value);

			const mark = `\0${slots.length}\0`;

			slots.push({ mark, tokens: part });

			return mark;
		})
		.join("");

	return { text, slots };
};

const isParenthesizedValue = (token, previous) => {
	return (
		token.kind === "group" &&
		token.value === "(" &&
		(!previous ||
			(previous.kind === "code" &&
				["+", ":", "??", "||", "&&"].includes(previous.value)))
	);
};

const isUnresolvedName = (token, { previous, next }, seen) => {
	return (
		token.kind === "code" &&
		PROPERTY.test(token.value) &&
		!seen.has(token.value) &&
		![".", "?."].includes(previous?.value) &&
		![".", "?.", "(", "["].includes(next?.value)
	);
};

export const readContentAttributes = (styles) => {
	const attributes = new Set(ATTRIBUTES);

	for (const text of styles)
		for (const [, value] of resolveUncommentedCss(text).matchAll(CSS_CONTENT)) {
			for (const [, name] of value.matchAll(CSS_ATTRIBUTE_CALL))
				attributes.add(name.toLowerCase());
		}

	return attributes;
};

const checkMarkupText = (
	text,
	base,
	{ markupBindings: { slots, bindings }, collector },
) => {
	const { attributes, checkLiteralWords } = collector;

	checkMarkup(text, base, {
		attributes,
		checkers: {
			checkStyle: (source, line) =>
				checkStylesheet(source, line, checkLiteralWords),
			checkScript: (source) =>
				checkScriptTokens(parseLexemes(source), collector, bindings),
			read(value, target, line) {
				checkLiteralWords(target, value, line);
				for (const { mark, tokens } of slots)
					if (value.includes(mark))
						checkValue(tokens, target, {
							valueBindings: { bindings },
							collector,
						});
			},
		},
	});
};

const checkLiteralValue = (token, target, { bindings, collector }) => {
	const value = parseLiteralValue(token.value);
	const isMarkup = isMarkupValue(target) || target === "markup text";

	if (isMarkup && (TAG.test(value) || ATTRIBUTE_FRAGMENT.test(value)))
		checkMarkupText(value, token.line, {
			markupBindings: { slots: token.slots, bindings },
			collector,
		});
	else {
		collector.checkLiteralWords(target, value, token.line);
		for (const { tokens } of token.slots)
			checkValue(tokens, target, { valueBindings: { bindings }, collector });
	}
};

const checkValue = (
	tokens,
	target,
	{ valueBindings: { bindings, seen = new Set() }, collector },
) => {
	const question = tokens.findIndex(
		(token) => token.kind === "code" && token.value === "?",
	);

	if (question >= 0) {
		checkValue(tokens.slice(question + 1), target, {
			valueBindings: { bindings, seen },
			collector,
		});

		return;
	}
	if (isJoinedMarkup(tokens, target)) {
		const { text, slots } = readJoinedMarkup(tokens);

		checkMarkupText(text, tokens[0].line, {
			markupBindings: { slots, bindings },
			collector,
		});

		return;
	}
	for (const [index, token] of tokens.entries()) {
		const previous = tokens[index - 1];
		const next = tokens[index + 1];

		if (token.kind === "text")
			checkLiteralValue(token, target, { bindings, collector });
		else if (isParenthesizedValue(token, previous))
			checkValue(token.children, target, {
				valueBindings: { bindings, seen },
				collector,
			});
		else if (isUnresolvedName(token, { previous, next }, seen)) {
			const value = bindings.get(token.value);

			if (value)
				checkValue(value, target, {
					valueBindings: { bindings, seen: new Set([...seen, token.value]) },
					collector,
				});
		}
	}
};

const checkScriptMemberCall = (member, following, { bindings, collector }) => {
	if (following?.kind !== "group" || following.value !== "(") return;
	if (!(SETTERS.has(member) || member === "setAttribute")) return;

	const args = parseArguments(following.children);

	if (member === "setAttribute") {
		const [name] = args[0];
		const attribute =
			name?.kind === "text"
				? parseLiteralValue(name.value).toLowerCase()
				: undefined;

		if (collector.attributes.has(attribute))
			checkValue(args[1] ?? [], attribute, {
				valueBindings: { bindings },
				collector,
			});

		return;
	}

	const argument = SETTERS.get(member);

	for (const value of argument < 0 ? args : [args[argument] ?? []])
		checkValue(value, member, { valueBindings: { bindings }, collector });
};

const checkScriptMember = (tokens, index, { bindings, collector }) => {
	const { name: member, receiver } = readMemberAt(tokens, index) ?? {};
	const following = tokens[index + 1];
	const readerProperty = findReaderProperty(
		member,
		collector.attributes,
		bindings.get(receiver),
	);

	if (readerProperty && ASSIGNMENT_OPERATORS.has(following?.value))
		checkValue(resolveValueEnd(tokens, index + 2), readerProperty, {
			valueBindings: { bindings },
			collector,
		});
	checkScriptMemberCall(member, following, { bindings, collector });
};

const checkScriptTextToken = (token, bindings, collector) => {
	const value = parseLiteralValue(token.value);

	if (TAG.test(value) || ATTRIBUTE_FRAGMENT.test(value))
		checkMarkupText(value, token.line, {
			markupBindings: { slots: token.slots, bindings },
			collector,
		});
	for (const slot of token.slots)
		checkScriptTokens(slot.tokens, collector, bindings);
};

const checkScriptTokens = (tokens, collector, inherited = new Map()) => {
	const bindings = new Map(inherited);

	for (const [index, token] of tokens.entries()) {
		if (token.kind === "code" && ["const", "let", "var"].includes(token.value))
			for (const [name, value] of readDeclarationBindings(tokens, index + 1))
				bindings.set(name, value);
		if (token.kind === "text") checkScriptTextToken(token, bindings, collector);
		checkScriptMember(tokens, index, { bindings, collector });
		if (token.kind === "group")
			checkScriptTokens(token.children, collector, bindings);
	}
};

const findSourceWords = (file, source, attributes) => {
	const findings = new Set();
	const collector = {
		attributes,
		checkLiteralWords(target, value, line) {
			const text = value.replace(SLOT, " ").replace(/\s+/g, " ").trim();

			if (LETTER.test(text))
				findings.add(`${file}:${line}: ${target} ${JSON.stringify(text)}`);
		},
	};

	if (file.endsWith(".css"))
		checkStylesheet(source, 1, collector.checkLiteralWords);
	else if (MARKUP_EXTENSION.test(file)) {
		const text = file.endsWith(".svg")
			? source.replace(DRAWING_SLOT, "")
			: source;

		checkMarkupText(text, 1, {
			markupBindings: { slots: [], bindings: new Map() },
			collector,
		});
	} else checkScriptTokens(parseLexemes(source), collector);

	return [...findings];
};

export const readInterfaceSourceFindings = (sources) => {
	const attributes = readContentAttributes(
		sources.filter(({ file }) => file.endsWith(".css")).map(({ text }) => text),
	);
	return sources.flatMap(({ file, text }) =>
		findSourceWords(file, text, attributes),
	);
};
