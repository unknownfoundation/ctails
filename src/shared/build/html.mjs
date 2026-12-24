// Read generated markup with source locations so a page finding can identify the text or element it judges.

const htmlSpace = /\s/;

const rawCloseTag = /^<\/[^>]*>/;

const voidElements = new Set([
	"area",
	"base",
	"br",
	"col",
	"embed",
	"hr",
	"img",
	"input",
	"link",
	"meta",
	"param",
	"source",
	"track",
	"wbr",
]);

const codeElements = new Set(["script", "style"]);

const plainTextElements = new Set(["textarea", "title"]);

const ends = {
	li: ["li"],
	dt: ["dt", "dd"],
	dd: ["dt", "dd"],
	tr: ["tr"],
	td: ["td", "th"],
	th: ["td", "th"],
	option: ["option"],
	p: ["p"],
};

const namedEntities = new Map([
	["amp", "&"],
	["lt", "<"],
	["gt", ">"],
	["quot", '"'],
	["apos", "'"],
	["nbsp", " "],
	["ndash", "–"],
	["mdash", "—"],
	["hellip", "…"],
	["middot", "·"],
	["times", "×"],
	["rsquo", "’"],
	["lsquo", "‘"],
	["rdquo", "”"],
	["ldquo", "“"],
	["copy", "©"],
	["shy", "­"],
	["thinsp", " "],
	["ensp", " "],
	["emsp", " "],
	["minus", "−"],
	["rarr", "→"],
	["larr", "←"],
	["AMP", "&"],
	["LT", "<"],
	["GT", ">"],
	["QUOT", '"'],
	["sol", "/"],
	["bsol", "\\"],
	["colon", ":"],
	["period", "."],
	["lowbar", "_"],
	["UnderBar", "_"],
	["Tab", "\t"],
	["NewLine", "\n"],
	["excl", "!"],
	["num", "#"],
	["dollar", "$"],
	["percnt", "%"],
	["lpar", "("],
	["rpar", ")"],
	["ast", "*"],
	["comma", ","],
	["semi", ";"],
	["equals", "="],
	["quest", "?"],
	["commat", "@"],
	["lsqb", "["],
	["rsqb", "]"],
	["lcub", "{"],
	["rcub", "}"],
	["lbrack", "["],
	["rbrack", "]"],
	["lbrace", "{"],
	["rbrace", "}"],
	["vert", "|"],
	["verbar", "|"],
	["VerticalLine", "|"],
]);

const blocks = new Set([
	"address",
	"article",
	"aside",
	"blockquote",
	"details",
	"dialog",
	"div",
	"dl",
	"fieldset",
	"figcaption",
	"figure",
	"footer",
	"form",
	"h1",
	"h2",
	"h3",
	"h4",
	"h5",
	"h6",
	"header",
	"hgroup",
	"hr",
	"main",
	"menu",
	"nav",
	"ol",
	"p",
	"pre",
	"search",
	"section",
	"table",
	"ul",
]);

// A block inside a boundary cannot close a paragraph outside it.
const paragraphBoundaries = new Set([
	"button",
	"td",
	"th",
	"caption",
	"table",
	"template",
	"object",
	"marquee",
]);

const entity = /&(?:#(\d+);?|#[xX]([0-9a-fA-F]+);?|([a-zA-Z][a-zA-Z0-9]*);)/g;

const HEXADECIMAL = 16;

const MAX_CODE_POINT = 0x10ffff;

const COMMENT_OPEN = "<!--";

const COMMENT_CLOSE = "-->";

const tagName = /^[a-zA-Z][^\s/>]*/;

const attributeName = /^[^\s=/>]+/;

const unquotedValue = /^[^\s>]+/;

const findOpenParagraph = (from) => {
	for (let node = from; node.parent; node = node.parent) {
		if (node.name === "p") return node;
		if (paragraphBoundaries.has(node.name)) return null;
	}

	return null;
};

const buildElement = (
	name,
	{ attributes, parent, line, attributeLocations = {} },
) => ({
	type: "element",
	name,
	attributes,
	attributeLocations,
	children: [],
	parent,
	line,
});

const readAttributeValue = (html, from) => {
	let index = from;
	let value = "";
	let start = index;

	if (html[index] === "=") {
		index++;
		while (htmlSpace.test(html[index] ?? "")) index++;
		if (html[index] === '"' || html[index] === "'") {
			const close = html.indexOf(html[index], index + 1);
			const stop = close < 0 ? html.length : close;
			start = index + 1;
			value = html.slice(start, stop);
			index = stop + 1;
		} else {
			start = index;
			value = unquotedValue.exec(html.slice(index))?.[0] ?? "";
			index += value.length;
		}
	}

	return { value, start, end: index };
};

const findClosingParent = (open, name) => {
	for (let node = open; node.parent; node = node.parent)
		if (node.name === name) return node.parent;

	return open;
};

const readSpecialMarkupTag = (html, at) => {
	if (html.startsWith(COMMENT_OPEN, at)) {
		const close = html.indexOf(COMMENT_CLOSE, at + COMMENT_OPEN.length);

		return { end: close < 0 ? html.length : close + COMMENT_CLOSE.length };
	}

	const second = html[at + 1] ?? "";

	if (second === "!" || second === "?") {
		const close = html.indexOf(">", at);

		return { end: close < 0 ? html.length : close + 1 };
	}
	if (second === "/") {
		const closingTag = tagName.exec(html.slice(at + 2))?.[0];
		const close = html.indexOf(">", at);

		return { end: close < 0 ? html.length : close + 1, closingTag };
	}

	return null;
};

export const isCodeElement = (name) => codeElements.has(name);

// Keep unknown entities visible so a checker can report their exact spelling.
export const parseHtmlEntities = (text, onEscape = () => null) => {
	return text.replace(
		entity,
		(whole, ...[decimal, hexadecimal, named, index]) => {
			const codePoint =
				decimal !== undefined
					? Number(decimal)
					: parseInt(hexadecimal, HEXADECIMAL);
			let decoded = namedEntities.get(named) ?? whole;
			if (decimal !== undefined || hexadecimal !== undefined)
				decoded =
					codePoint <= MAX_CODE_POINT ? String.fromCodePoint(codePoint) : whole;

			onEscape(index, whole, decoded);

			return decoded;
		},
	);
};

// Quoted attribute values can contain a greater-than sign without ending the tag.
const readTag = (html, from, { tagStart, line }) => {
	let i = from;
	const attributes = {};
	const attributeLocations = {};

	while (i < html.length) {
		while (htmlSpace.test(html[i] ?? "")) i++;
		if (html[i] === ">")
			return {
				attributes,
				attributeLocations,
				selfClosing: false,
				end: i + 1,
			};
		if (html[i] === "/" && html[i + 1] === ">")
			return {
				attributes,
				attributeLocations,
				selfClosing: true,
				end: i + 2,
			};
		if (html[i] === "/") {
			i++;
			continue;
		}
		const name = attributeName.exec(html.slice(i))?.[0];
		if (!name) {
			i++;
			continue;
		}
		const nameStart = i;
		const nameLine = line + html.slice(tagStart, i).split("\n").length - 1;
		i += name.length;
		while (htmlSpace.test(html[i] ?? "")) i++;
		const { value, start, end } = readAttributeValue(html, i);
		i = end;
		const key = name.toLowerCase();
		attributes[key] = parseHtmlEntities(value);
		attributeLocations[key] = {
			line: nameLine,
			valueLine: line + html.slice(tagStart, start).split("\n").length - 1,
			nameStart,
			start,
			end: start + value.length,
		};
	}

	return {
		attributes,
		attributeLocations,
		selfClosing: false,
		end: html.length,
	};
};

const writeRawText = (html, at, { node, lower, line }) => {
	const close = html.slice(at).search(new RegExp(`</${lower}\\s*>`, "i"));
	const stop = close < 0 ? html.length : at + close;
	const bodyLine = line;
	const start = at;
	const body = html.slice(start, stop);

	if (body !== "")
		node.children.push({
			type: "text",
			text: codeElements.has(lower) ? body : parseHtmlEntities(body),
			parent: node,
			line: bodyLine,
			start,
			end: stop,
		});

	const closeTag = rawCloseTag.exec(html.slice(stop))?.[0];

	return stop + (closeTag?.length ?? 0);
};

export const parseHtml = (html) => {
	const root = buildElement("#document", {
		attributes: {},
		parent: null,
		line: 1,
	});
	let open = root;
	let at = 0;
	let line = 1;

	const writeSourceOffset = (to) => {
		for (let i = at; i < to; i++) if (html[i] === "\n") line++;
		at = to;
	};
	const writeText = (raw, { decoded, startLine, start }) => {
		if (raw !== "")
			open.children.push({
				type: "text",
				text: decoded ? parseHtmlEntities(raw) : raw,
				parent: open,
				line: startLine,
				start,
				end: start + raw.length,
			});
	};

	const writeOpeningTag = () => {
		const name = tagName.exec(html.slice(at + 1))?.[0];

		if (!name) {
			const startLine = line;
			writeSourceOffset(at + 1);
			writeText("<", { decoded: false, startLine, start: at - 1 });

			return;
		}

		const lower = name.toLowerCase();
		const startLine = line;
		const { attributes, attributeLocations, selfClosing, end } = readTag(
			html,
			at + 1 + name.length,
			{ tagStart: at, line },
		);

		writeSourceOffset(end);
		if (ends[lower]?.includes(open.name)) open = open.parent;
		if (blocks.has(lower)) {
			const paragraph = findOpenParagraph(open);
			if (paragraph) open = paragraph.parent;
		}

		const node = buildElement(lower, {
			attributes,
			parent: open,
			line: startLine,
			attributeLocations,
		});

		open.children.push(node);
		if (voidElements.has(lower) || selfClosing) return;

		const rawText = codeElements.has(lower) || plainTextElements.has(lower);

		if (rawText) {
			writeSourceOffset(writeRawText(html, at, { node, lower, line }));

			return;
		}
		open = node;
	};

	while (at < html.length) {
		const next = html.indexOf("<", at);
		const textEnd = next < 0 ? html.length : next;
		if (textEnd > at) {
			const startLine = line;
			const raw = html.slice(at, textEnd);
			writeSourceOffset(textEnd);
			writeText(raw, { decoded: true, startLine, start: textEnd - raw.length });
			continue;
		}
		const specialTag = readSpecialMarkupTag(html, at);

		if (specialTag) {
			writeSourceOffset(specialTag.end);
			if (specialTag.closingTag)
				open = findClosingParent(open, specialTag.closingTag.toLowerCase());
			continue;
		}
		writeOpeningTag();
	}

	return root;
};

export function* listMarkupNodes(node) {
	yield node;
	for (const child of node.children ?? []) yield* listMarkupNodes(child);
}

export function* readAncestors(node) {
	for (let current = node; current; current = current.parent) yield current;
}

// Preserve no-break spaces and joiners because the record owns those characters.
export const formatCollapsedText = (text) =>
	text.replace(/[ \t\r\n\f]+/g, " ").trim();

export const readTextContent = (node) => {
	let out = "";

	for (const member of listMarkupNodes(node))
		if (member.type === "text" && !codeElements.has(member.parent?.name))
			out += member.text;

	return out;
};
