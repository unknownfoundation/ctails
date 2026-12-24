// Recognize comment tokens so source examples and data values keep their own rules.
import { parseScript } from "../../shared/syntax/read-program.mjs";

const PYTHON_COMMENT_START = /^(?:#|"""|''')/;

const YAML_EXTENSION = /\.ya?ml$/;

const YAML_COMMENT_START = /^#/;

const QUOTED_TOKEN_START = /^["'`]/;

const CSS_COMMENT_START = /^\/\*/;

const JSON_DESCRIPTION =
	/"([$]description|[$]comment|description|_|note)"\s*:\s*("(?:\\.|[^"\\])*")/g;

const JSON_HEADER = /"head"\s*:\s*\[((?:\s|,|"(?:\\.|[^"\\])*")*)\]/g;

const JSON_STRING = /"(?:\\.|[^"\\])*"/g;

const MARKUP_COMMENT = /<!--[\s\S]*?-->/g;

const MARKUP_TAGS =
	/<!--[\s\S]*?(?:-->|$)|<!\[CDATA\[[\s\S]*?(?:\]\]>|$)|<\/?([a-z][^\s/<>"']*)(?=[\s/>])(?:[^"'<>]|"[^"]*"|'[^']*')*>/gi;

const RAW_MARKUP_ELEMENTS = new Set(["script", "style", "textarea", "title"]);

const MARKUP_CONTEXTS = new Set(["svg", "math", "foreignobject"]);

const STYLE_TOKENS = /\/\*[\s\S]*?\*\/|"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/g;

const SCRIPT_TOKENS =
	/\/\*[\s\S]*?\*\/|\/\/[^\r\n]*|"(?:\\.|[^"\\\r\n])*"|'(?:\\.|[^'\\\r\n])*'|`(?:\\[\s\S]|[^`\\])*`|\/(?![/*\s])(?:\\.|\[(?:\\.|[^\]\\\r\n])*\]|[^/\\[\r\n])+\/[dgimsuvy]*(?=$|[\s,;.)}\]])/g;

const SCRIPT_TEMPLATE = /^\s*\(\s*(?:async\s+)?(?:\([^)]*\)\s*=>|function\b)/;

const PYTHON_TOKENS =
	/#[^\r\n]*|"""[\s\S]*?"""|'''[\s\S]*?'''|"(?:\\.|[^"\\\r\n])*"|'(?:\\.|[^'\\\r\n])*'/g;

const YAML_TOKENS =
	/(?<!\S)#[^\r\n]*|"(?:\\.|[^"\\\r\n])*"|'(?:''|[^'\r\n])*'/g;

const DIAGNOSTIC_CALL =
	/(?:\bnew\s+(?:[A-Z]\w*)?Error|\b(?:warn|fault|writeOutputLine|writeProblemLine|console\.(?:error|warn|log|info)))\s*\(\s*$/;

const CONTINUED_MESSAGE = /^\s*\+\s*$/;

/**
 * @param {string[]} contexts
 * @param {string} name
 * @param {string} tag
 */
const resolveMarkupContexts = (contexts, name, tag) => {
	if (!MARKUP_CONTEXTS.has(name)) return contexts;
	if (tag.startsWith("</")) {
		return contexts.at(-1) === name ? contexts.slice(0, -1) : contexts;
	}

	return tag.endsWith("/>") ? contexts : [...contexts, name];
};

/** @param {string} quotedString */
const parseJsonString = (quotedString) => {
	/** @type {unknown} */
	const text = JSON.parse(quotedString);

	if (typeof text !== "string") throw new TypeError("Expected a JSON string.");

	return text;
};

/** @param {string} text @returns {Generator<RegExpExecArray, void, unknown>} */
function* readScriptComments(text) {
	for (const token of text.matchAll(SCRIPT_TOKENS)) {
		if (token[0].startsWith("//") || token[0].startsWith("/*")) yield token;
		if (token[0].startsWith("`")) {
			const body = token[0].slice(1, -1);
			if (SCRIPT_TEMPLATE.test(body)) {
				for (const comment of readScriptComments(body)) {
					comment.index += token.index + 1;
					yield comment;
				}
				continue;
			}
			for (const comment of token[0].matchAll(MARKUP_COMMENT)) {
				comment.index += token.index;
				yield comment;
			}
		}
	}
}

/**
 * @param {string} text
 * @param {RegExp} tokens
 * @param {RegExp} commentStart
 */
function* readMatchingComments(text, tokens, commentStart) {
	for (const token of text.matchAll(tokens)) {
		if (commentStart.test(token[0])) yield token;
	}
}

/** @param {string} text */
const readStyleComments = (text) => {
	return readMatchingComments(text, STYLE_TOKENS, CSS_COMMENT_START);
};

/**
 * @param {string} text
 * @param {{ isSvg: boolean }} options
 */
function* readMarkupComments(text, { isSvg }) {
	yield* text.matchAll(MARKUP_COMMENT);

	const tags = new RegExp(MARKUP_TAGS);
	let contexts = isSvg ? ["svg"] : [];

	for (let tag = tags.exec(text); tag; tag = tags.exec(text)) {
		const name = tag[1]?.toLowerCase();
		if (!name) continue;
		contexts = resolveMarkupContexts(contexts, name, tag[0]);
		if (tag[0].startsWith("</") || !RAW_MARKUP_ELEMENTS.has(name)) continue;
		const context = contexts.at(-1);
		if (context && context !== "foreignobject" && tag[0].endsWith("/>")) {
			continue;
		}
		const start = tags.lastIndex;
		const closing = new RegExp(`</${name}\\s*>`, "gi");
		closing.lastIndex = start;
		const endTag = closing.exec(text);
		if (!endTag) break;
		tags.lastIndex = closing.lastIndex;
		if (name !== "script" && name !== "style") continue;
		const body = text.slice(start, endTag.index);
		const embeddedComments =
			name === "script" ? readScriptComments(body) : readStyleComments(body);
		for (const comment of embeddedComments) {
			comment.index += start;
			yield comment;
		}
	}
}

/**
 * @param {string} file
 * @param {string} text
 * @param {{schemaSuffix: string, headerFileSuffix: string}} settings
 */
function* readJsonComments(file, text, settings) {
	for (const token of text.matchAll(JSON_DESCRIPTION)) {
		if (token[1] === "description" && !file.endsWith(settings.schemaSuffix))
			continue;
		token[0] = parseJsonString(token[2]);
		yield token;
	}
	if (!file.endsWith(settings.headerFileSuffix)) return;
	for (const header of text.matchAll(JSON_HEADER)) {
		const start = header.index + header[0].indexOf("[") + 1;
		for (const comment of header[1].matchAll(JSON_STRING)) {
			comment.index += start;
			comment[0] = parseJsonString(comment[0]);
			yield comment;
		}
	}
}

/**
 * @param {string} file
 * @param {string} text
 */
export const readScriptSourceComments = (file, text) => {
	/** @type {{ 0: string, index: number }[]} */
	const comments = [];

	try {
		parseScript(text, file, (...[, , start, end]) => {
			if (!text.startsWith("#!", start))
				comments.push({ 0: text.slice(start, end), index: start });
		});
	} catch (error) {
		if (!(error instanceof Error && error.cause instanceof SyntaxError))
			throw error;

		// Incomplete syntax leaves raw comments readable even when parsing fails.
		return [...readScriptComments(text)];
	}

	return comments;
};

/**
 * @param {string} file
 * @param {string} text
 * @param {{schemaSuffix: string, headerFileSuffix: string}} settings
 * @returns {Generator<RegExpExecArray, void, unknown>}
 */
export function* readComments(file, text, settings) {
	if (file.endsWith(".json")) {
		yield* readJsonComments(file, text, settings);
	} else if (file.endsWith(".html") || file.endsWith(".svg")) {
		yield* readMarkupComments(text, { isSvg: file.endsWith(".svg") });
	} else if (file.endsWith(".css")) {
		yield* readStyleComments(text);
	} else if (file.endsWith(".py")) {
		yield* readMatchingComments(text, PYTHON_TOKENS, PYTHON_COMMENT_START);
	} else if (YAML_EXTENSION.test(file)) {
		yield* readMatchingComments(text, YAML_TOKENS, YAML_COMMENT_START);
	} else {
		yield* readScriptComments(text);
	}
}

/**
 * @param {string} text
 * @returns {Generator<RegExpExecArray, void, unknown>}
 */
export function* readDiagnosticRanges(text) {
	let end = 0;
	let isMessage = false;

	for (const token of text.matchAll(SCRIPT_TOKENS)) {
		const isLiteral = QUOTED_TOKEN_START.test(token[0]);
		const before = text.slice(end, token.index);
		end = token.index + token[0].length;
		isMessage =
			isLiteral &&
			(DIAGNOSTIC_CALL.test(before) ||
				(isMessage && CONTINUED_MESSAGE.test(before)));
		if (isMessage) {
			token[0] = token[0]
				.slice(1, -1)
				.replace(/\$\{[^}]*\}/g, (slot) => slot.replace(/[^\n]/g, "x"));
			yield token;
		}
	}
}
