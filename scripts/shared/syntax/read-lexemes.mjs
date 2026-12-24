// Only quoted values can supply reader words, so ignore comments and regular expressions.
const WHITESPACE = /\s/;

const REGEXP = /\/(?:\\[^\n]|\[(?:\\[^\n]|[^\]\\\n])*\]|[^/\\[\n])+\/[a-z]*/y;

const TOKEN =
	/[\p{ID_Start}$_][\p{ID_Continue}$]*|\d+(?:\.\d+)?|===|!==|=>|\?\.|\?\?=|\|\|=|&&=|\+=|==|!=|<=|>=|\?\?|\|\||&&|[^\s]/uy;

const COMMENT = /\/\/[^\n]*|\/\*[\s\S]*?\*\//y;

const REGEXP_AFTER = /^(?:[=,;:({[!&|?]|=>|return|throw|case|yield)$/;

/** @type {Set<string | undefined>} */
const CONTROL_CONDITION = new Set(["if", "while", "for", "with"]);

const CONDITION_KEYWORD_INDEX = -2;

const FOR_AWAIT_KEYWORD_INDEX = -3;

const HEXADECIMAL = 16;

const OCTAL = 8;

const MAXIMUM_CODE_POINT = 0x10ffff;

const FIRST_SURROGATE = 0xd800;

const LAST_SURROGATE = 0xdfff;

const SIMPLE_ESCAPE = { n: "\n", r: "\r", t: "\t", f: "\f", v: "\v", b: "\b" };

const STRING_ESCAPE =
	/\\(?:u\{([\da-fA-F]+)\}|u([\da-fA-F]{4})|x([\da-fA-F]{2})|([0-3][0-7]{0,2}|[4-7][0-7]?)|(\r\n|[\n\r\u2028\u2029])|([^\n]))/g;

const CSS_ESCAPE =
	/\\(?:([\da-f]{1,6})(?:\r\n|[ \t\r\n\f])?|(\r\n|[\r\n\f])|([^\n]))/gi;

const hasPatternAtOffset = (source, offset, pattern) => {
	pattern.lastIndex = offset;

	return pattern.exec(source)?.[0];
};

/** @typedef {{kind: string, value: string}} Lexeme */

/** @param {Lexeme[]} tokens */
const canReadRegexp = (tokens) => {
	const previous = tokens.at(-1);
	if (!previous) return true;
	if (previous.kind === "group" && previous.value === "(") {
		const statement = tokens.at(CONDITION_KEYWORD_INDEX)?.value;
		return (
			CONTROL_CONDITION.has(statement) ||
			(statement === "await" &&
				tokens.at(FOR_AWAIT_KEYWORD_INDEX)?.value === "for")
		);
	}
	return REGEXP_AFTER.test(previous.value);
};

export const parseLexemes = (source, onComment = () => undefined) => {
	let offset = 0;
	let line = 1;
	const readSourceToken = (length) => {
		const piece = source.slice(offset, offset + length);

		line += piece.split("\n").length - 1;
		offset += length;

		return piece;
	};

	const parseQuotedLexeme = (quote) => {
		const start = line;

		readSourceToken(1);

		let value = "";
		const slots = [];
		const pieces = [];
		let pieceStart = offset;

		while (offset < source.length && source[offset] !== quote) {
			if (source[offset] === "\\") {
				const escaped = readSourceToken(2);
				value += escaped === "\\\n" ? "\n" : escaped;
			} else if (quote === "`" && source.startsWith("${", offset)) {
				pieces.push({
					start: pieceStart,
					value: source.slice(pieceStart, offset),
				});
				readSourceToken(2);
				const before = line;
				const tokens = parseLexemeSequence("}");
				const mark = `\0${slots.length}\0`;
				slots.push({ mark, tokens });
				value += mark + "\n".repeat(line - before);
				pieceStart = offset;
			} else {
				value += readSourceToken(1);
			}
		}
		pieces.push({ start: pieceStart, value: source.slice(pieceStart, offset) });
		readSourceToken(1);

		return { kind: "text", value, slots, pieces, line: start };
	};

	/** @param {Lexeme[]} tokens */
	const readNextLexeme = (tokens) => {
		const character = source[offset];

		if (WHITESPACE.test(character)) {
			readSourceToken(1);

			return;
		}

		const comment = hasPatternAtOffset(source, offset, COMMENT);

		if (comment) {
			onComment(comment, line, offset);
			readSourceToken(comment.length);

			return;
		}

		const regex =
			character === "/" &&
			canReadRegexp(tokens) &&
			hasPatternAtOffset(source, offset, REGEXP);
		const start = line;

		if (regex) {
			readSourceToken(regex.length);

			return { kind: "regexp", value: regex, line: start };
		}
		if ("\"'`".includes(character)) return parseQuotedLexeme(character);

		const end = { "(": ")", "[": "]", "{": "}" }[character];

		if (end) {
			readSourceToken(1);

			return {
				kind: "group",
				value: character,
				children: parseLexemeSequence(end),
				line: start,
			};
		}

		const value = readSourceToken(
			hasPatternAtOffset(source, offset, TOKEN)?.length ?? 1,
		);

		return { kind: "code", value, line: start };
	};

	const parseLexemeSequence = (close) => {
		const tokens = [];

		while (offset < source.length) {
			if (source[offset] === close) {
				readSourceToken(1);
				break;
			}
			const token = readNextLexeme(tokens);

			if (token) tokens.push(token);
		}

		return tokens;
	};

	return parseLexemeSequence();
};

export const parseLiteralValue = (value, onEscape = () => undefined) => {
	return value.replace(
		STRING_ESCAPE,
		(...[whole, point, wide, short, octal, continuation, single, index]) => {
			const code = parseInt(point ?? wide ?? short, HEXADECIMAL);
			let decoded;
			if (point || wide || short) {
				if (code <= MAXIMUM_CODE_POINT) {
					decoded = String.fromCodePoint(code);
				} else {
					decoded = whole;
				}
			} else {
				if (octal) {
					decoded = String.fromCharCode(parseInt(octal, OCTAL));
				} else {
					if (continuation) {
						decoded = "";
					} else {
						decoded = SIMPLE_ESCAPE[single] ?? single;
					}
				}
			}

			onEscape(index, whole, decoded);

			return decoded;
		},
	);
};

export const parseCssValue = (value, onEscape = () => undefined) => {
	return value.replace(
		CSS_ESCAPE,
		(...[whole, point, continuation, single, index]) => {
			const code = point ? parseInt(point, HEXADECIMAL) : 0;
			let decoded;
			if (point) {
				if (
					code > 0 &&
					code <= MAXIMUM_CODE_POINT &&
					!(code >= FIRST_SURROGATE && code <= LAST_SURROGATE)
				) {
					decoded = String.fromCodePoint(code);
				} else {
					decoded = "\uFFFD";
				}
			} else {
				if (continuation) {
					decoded = "";
				} else {
					decoded = single;
				}
			}

			onEscape(index, whole, decoded);

			return decoded;
		},
	);
};
