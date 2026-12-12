// Read quoted JavaScript text and the nesting around it. Comments and regexp bodies cannot supply page words.
const REGEXP = /\/(?:\\[^\n]|\[(?:\\[^\n]|[^\]\\\n])*\]|[^/\\[\n])+\/[a-z]*/y;
const TOKEN =
	/[\p{ID_Start}$_][\p{ID_Continue}$]*|\d+(?:\.\d+)?|===|!==|=>|\?\.|\?\?=|\|\|=|&&=|\+=|==|!=|<=|>=|\?\?|\|\||&&|[^\s]/uy;
const COMMENT = /\/\/[^\n]*|\/\*[\s\S]*?\*\//y;
const REGEXP_AFTER = /^(?:[=,;:({[!&|?]|=>|return|throw|case|yield)$/;

const HEXADECIMAL = 16;
const OCTAL = 8;
const SIMPLE_ESCAPE = { n: "\n", r: "\r", t: "\t", f: "\f", v: "\v", b: "\b" };
const STRING_ESCAPE =
	/\\(?:u\{([\da-fA-F]+)\}|u([\da-fA-F]{4})|x([\da-fA-F]{2})|([0-3][0-7]{0,2}|[4-7][0-7]?)|(\r\n|[\n\r\u2028\u2029])|([^\n]))/g;
const CSS_ESCAPE =
	/\\(?:([\da-f]{1,6})(?:\r\n|[ \t\r\n\f])?|(\r\n|[\r\n\f])|([^\n]))/gi;

function at(source, offset, pattern) {
	pattern.lastIndex = offset;
	return pattern.exec(source)?.[0];
}

export function lexemes(source, onComment = () => {}) {
	let offset = 0;
	let line = 1;
	function take(length) {
		const piece = source.slice(offset, offset + length);
		line += piece.split("\n").length - 1;
		offset += length;
		return piece;
	}

	function quoted(quote) {
		const start = line;
		take(1);
		let value = "";
		const slots = [];
		const pieces = [];
		let pieceStart = offset;
		while (offset < source.length && source[offset] !== quote) {
			if (source[offset] === "\\") {
				const escaped = take(2);
				value += escaped === "\\\n" ? "\n" : escaped;
			} else if (quote === "`" && source.startsWith("${", offset)) {
				pieces.push({
					start: pieceStart,
					value: source.slice(pieceStart, offset),
				});
				take(2);
				const before = line;
				const tokens = sequence("}");
				const mark = "\0" + slots.length + "\0";
				slots.push({ mark, tokens });
				value += mark + "\n".repeat(line - before);
				pieceStart = offset;
			} else {
				value += take(1);
			}
		}
		pieces.push({ start: pieceStart, value: source.slice(pieceStart, offset) });
		take(1);
		return { kind: "text", value, slots, pieces, line: start };
	}

	function sequence(close) {
		const tokens = [];
		while (offset < source.length) {
			const character = source[offset];
			if (character === close) {
				take(1);
				break;
			}
			if (/\s/.test(character)) {
				take(1);
				continue;
			}
			const comment = at(source, offset, COMMENT);
			if (comment) {
				onComment(comment, line, offset);
				take(comment.length);
				continue;
			}
			const previous = tokens.at(-1);
			const regex =
				character === "/" &&
				(!previous || REGEXP_AFTER.test(previous.value)) &&
				at(source, offset, REGEXP);
			if (regex) {
				tokens.push({ kind: "regexp", value: regex, line });
				take(regex.length);
				continue;
			}
			if ("\"'`".includes(character)) {
				tokens.push(quoted(character));
				continue;
			}
			const start = line;
			const end = { "(": ")", "[": "]", "{": "}" }[character];
			if (end) {
				take(1);
				tokens.push({
					kind: "group",
					value: character,
					children: sequence(end),
					line: start,
				});
				continue;
			}
			const value = take(at(source, offset, TOKEN)?.length ?? 1);
			tokens.push({ kind: "code", value, line: start });
		}
		return tokens;
	}

	return sequence();
}

export function decodedLiteral(value, onEscape = () => {}) {
	return value.replace(
		STRING_ESCAPE,
		(whole, point, wide, short, octal, continuation, single, index) => {
			const code = parseInt(point ?? wide ?? short, HEXADECIMAL);
			const decoded =
				point || wide || short
					? code <= 0x10ffff
						? String.fromCodePoint(code)
						: whole
					: octal
						? String.fromCharCode(parseInt(octal, OCTAL))
						: continuation
							? ""
							: (SIMPLE_ESCAPE[single] ?? single);
			onEscape(index, whole, decoded);
			return decoded;
		},
	);
}

export function decodedCss(value, onEscape = () => {}) {
	return value.replace(
		CSS_ESCAPE,
		(whole, point, continuation, single, index) => {
			const code = point ? parseInt(point, HEXADECIMAL) : 0;
			const decoded = point
				? code > 0 && code <= 0x10ffff && !(code >= 0xd800 && code <= 0xdfff)
					? String.fromCodePoint(code)
					: "\uFFFD"
				: continuation
					? ""
					: single;
			onEscape(index, whole, decoded);
			return decoded;
		},
	);
}
