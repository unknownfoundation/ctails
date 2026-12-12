// The judgement of the laws check, for one site's built files: no price in a site's words, every choice a page shows is a
// choice of the data, and nothing loads from another host. Pure: the data a choice names comes as `context.resolve(ref)`.
//
//   Price: the text of a block (the text nodes of one block element, inline elements joined, so `<span>$</span>5` is `$5`) that
//   is a word of the site or lies in no mark (a `data-field` text comes from a local record), and
//   an `aria-label`, `title`, `alt`, `placeholder` or `aria-description`, holds a currency symbol beside a figure, a figure
//   beside a currency code, a figure beside "dollars", "euros" or "cents". A `hidden` subtree is read like any other.
//   Choice: an element `data-choice-from="<product>/<file>#<path>"` names, a choice in the local question or card record
//   (`choices[...]`, `wrong_choices[...]` or `answer`); inside an element `data-choices-from="<reference of the question or
//   the card>"` it names a choice of that one, every `button`, `li` and `label` of such an element is a choice and carries the
//   mark itself or inside an element that does, and such an element shows at least one.
//   Host: a built page, stylesheet, script or drawing loads nothing whose address is another host's (a scheme, `//`, or what
//   a browser reads as one: a backslash for a slash, tabs and line breaks inside, white space before): `src`, `srcset`,
//   `imagesrcset`, `poster`, `data`, `action`, `formaction`, `ping`, a `base` href, a `link` that is no declaration (an
//   alternate style sheet is one), an `href` of a drawing's `use`, `image` or `script`, a `url()` or `@import`, a refresh, an
//   import map, and a script's `fetch`, `import()`, a static `import` or `export` from, `new WebSocket`, `new Worker`, `.src =`
//   or request of an absolute address, in a script file, an inline script and an event attribute. A link a reader follows
//   (`<a href>`) loads nothing.
import { parse, walk, lineage, collapse, isCode, decode } from "../html.mjs";
import { parseRef } from "../refs.mjs";
import {
	decodedCss,
	decodedLiteral,
	lexemes,
} from "../interface-words/lexemes.mjs";
import { judgeSoupReference } from "./soup-reference.mjs";
import { judgeTargets } from "./targets.mjs";

const MARKS = ["data-label", "data-field", "data-supplement"];
const NOT_SHOWN = new Set(["head", "template", "noscript", "defs", "symbol"]);
// elements that stay inside the line of their parent; any other starts a block of its own
const INLINE = new Set([
	"a",
	"abbr",
	"b",
	"bdi",
	"bdo",
	"cite",
	"code",
	"data",
	"dfn",
	"em",
	"i",
	"kbd",
	"label",
	"mark",
	"q",
	"s",
	"samp",
	"small",
	"span",
	"strong",
	"sub",
	"sup",
	"time",
	"tspan",
	"u",
	"var",
]);
const TEXT_ATTRIBUTES = [
	"aria-label",
	"title",
	"alt",
	"placeholder",
	"aria-description",
];
const CHOICE_ELEMENTS = new Set(["button", "li", "label"]);
const CURRENCY_SYMBOL = "[$\u20ac\u00a3\u00a5\u20b9\u20bd\u00a2]";
const CURRENCY_CODE = "(?:USD|EUR|GBP|CHF|JPY|INR)";
const FIGURE = "\\d[\\d.,]*";
const PRICE = new RegExp(
	[
		`${CURRENCY_SYMBOL}\\s?(?:\\d|[.,]\\d)`,
		`${FIGURE}\\s?${CURRENCY_SYMBOL}`,
		`\\b${CURRENCY_CODE}\\s?${FIGURE}`,
		`${FIGURE}\\s?${CURRENCY_CODE}\\b`,
		`${FIGURE}\\s?(?:U\\.?S\\.?\\s+)?(?:dollars?|euros?|cents?)\\b`,
	].join("|"),
	"i",
);
const CHOICE_PATH =
	/(?:^|\.)(?:choices|wrong_choices)\[[^\]]+\]$|(?:^|\.)answer$/;
// an address of another host: a scheme that reaches one, or no scheme and `//`
const FOREIGN = "(?:(?:https?|wss?|ftp):)?//";
const FOREIGN_ADDRESS = new RegExp(`^(?:${FOREIGN}|(?:https?|wss?|ftp):)`, "i");
const IGNORED_IN_ADDRESS = /[\t\n\r]/g;
const BEFORE_ADDRESS = /^[\u0000-\u0020]+/;
const BACKSLASH = /\\/g;
const CSS_ADDRESSES = [
	/url\(\s*['"]?\s*([^'")\s]+)/gi,
	/@import\s+(?:url\(\s*)?['"]?\s*([^'")\s;]+)/gi,
];
// the call that loads, and the address up to its quote, so a finding names the host
const SCRIPT_ADDRESS = new RegExp(
	`(?:${[
		`\\b(?:fetch|importScripts|sendBeacon)\\s*\\(\\s*['"\`]\\s*${FOREIGN}`,
		`\\bnew\\s+(?:WebSocket|EventSource|Request|Worker|SharedWorker|Audio|Image)\\s*\\(\\s*['"\`]\\s*${FOREIGN}`,
		`\\bimport\\s*\\(\\s*['"\`]\\s*${FOREIGN}`,
		`\\b(?:import|export)\\b[^;'"\`]*?\\bfrom\\s*['"\`]\\s*${FOREIGN}`,
		`\\bimport\\s*['"\`]\\s*${FOREIGN}`,
		`\\.open\\s*\\(\\s*['"\`]\\w+['"\`]\\s*,\\s*['"\`]\\s*${FOREIGN}`,
		`\\.src\\s*=\\s*['"\`]\\s*${FOREIGN}`,
		`setAttribute\\s*\\(\\s*['"\`]src['"\`]\\s*,\\s*['"\`]\\s*${FOREIGN}`,
		`url\\(\\s*['"]?\\s*${FOREIGN}`,
	].join("|")})[^'"\`\\s)]*`,
	"gi",
);
const IMPORT_MAP_ADDRESS = new RegExp(`['"]\\s*${FOREIGN}[^'"\\s]*`, "gi");
// a `link` whose every relation declares something about the page and fetches nothing
const LINK_DECLARES = new Set([
	"canonical",
	"alternate",
	"license",
	"author",
	"help",
	"me",
	"next",
	"prev",
	"search",
]);
const SCRIPT_TYPES = new Set([
	"",
	"module",
	"text/javascript",
	"application/javascript",
	"text/ecmascript",
	"application/ecmascript",
]);
const IMPORT_MAP = "importmap";
const LOADING_ATTRIBUTES = ["src", "poster", "data", "action", "formaction"];
const DRAWING_LOADERS = new Set(["use", "image", "feimage", "script"]);
const REFRESH = /url\s*=\s*(\S+)/i;
const EVENT_ATTRIBUTE = /^on[a-z]+$/;
const WHITE_SPACE = /\s+/;
const QUOTED_TEXT_LENGTH = 40;
// A delivered page works from a file or a host's subfolder, with no development package or machine folder.
const PACKAGE_FOLDER = /\bnode_modules\b/g;
const MACHINE_PATH =
	/(?<![\w./\\<-])(?:\/(?:Users|home|private|tmp|var|opt|etc|usr|bin|sbin|System|Library|Volumes|Applications|run|dev|proc|sys|mnt|media|root|boot|srv)(?:[/\\][^\s'"`<>)]*|(?=$|[\s'"`<>,;:!?)}\]]|\.(?:\s|$)))|(?:[a-z]:[/\\]|~\/|file:\/\/\/(?=[^\s'"<>/]))[^\s'"`<>)]*)/gi;
const ROOT_ADDRESS = /^\/(?!\/)/;
const RESOURCE_CALLS = new Set([
	"fetch",
	"sendBeacon",
	"Request",
	"Worker",
	"SharedWorker",
	"Audio",
	"Image",
	"WebSocket",
	"EventSource",
	"URL",
]);
const RESOURCE_ATTRIBUTES = new Set(["src", "href", "action"]);
const CSS_TOKEN =
	/\s+|\/\*[\s\S]*?\*\/|"(?:\\(?:\r\n|[\s\S])|[^"\\])*"|'(?:\\(?:\r\n|[\s\S])|[^'\\])*'|@?(?:[\w-]|\\(?:[a-f\d]{1,6}(?:\r\n|[ \t\r\n\f])?|[^\r\n\f]))+|[^\s]/giy;

const shown = (text) =>
	text.length > QUOTED_TEXT_LENGTH
		? `${text.slice(0, QUOTED_TEXT_LENGTH)}...`
		: text;
const lineOf = (text, index) => text.slice(0, index).split("\n").length;
const isForeign = (address) =>
	FOREIGN_ADDRESS.test(
		address
			.replace(IGNORED_IN_ADDRESS, "")
			.replace(BEFORE_ADDRESS, "")
			.replace(BACKSLASH, "/"),
	);
const isRootAddress = (address) =>
	ROOT_ADDRESS.test(
		address
			.replace(IGNORED_IN_ADDRESS, "")
			.replace(BEFORE_ADDRESS, "")
			.replace(BACKSLASH, "/"),
	);
const isBareSpecifier = (address) =>
	!/^(?:\.{1,2}\/|\/|[a-z][a-z\d+.-]*:)/i.test(address);

// the addresses a stylesheet's text names, with the index each is at
const cssAddresses = (text, patterns = CSS_ADDRESSES) =>
	patterns.flatMap((pattern) =>
		[...text.matchAll(pattern)].map((match) => ({
			address: match[1],
			index: match.index,
		})),
	);
const sourceSet = (value) =>
	value.split(",").map((candidate) => candidate.trim().split(WHITE_SPACE)[0]);

// the addresses an element loads, each with the attribute that holds it
function loadsOf(node, readCss = cssAddresses) {
	const out = [];
	const { attributes } = node;
	for (const name of LOADING_ATTRIBUTES)
		if (name in attributes) out.push([name, attributes[name]]);
	for (const name of ["srcset", "imagesrcset"])
		if (name in attributes)
			for (const address of sourceSet(attributes[name]))
				out.push([name, address]);
	if ("ping" in attributes)
		for (const address of attributes.ping.split(WHITE_SPACE))
			out.push(["ping", address]);
	if (node.name === "base" && "href" in attributes)
		out.push(["href", attributes.href]);
	if (node.name === "link" && "href" in attributes) {
		const relations = (attributes.rel ?? "")
			.toLowerCase()
			.split(WHITE_SPACE)
			.filter(Boolean);
		if (
			relations.length === 0 ||
			!relations.every((relation) => LINK_DECLARES.has(relation))
		)
			out.push(["href", attributes.href]);
	}
	if (DRAWING_LOADERS.has(node.name))
		for (const name of ["href", "xlink:href"])
			if (name in attributes) out.push([name, attributes[name]]);
	if (node.name === "meta" && /^refresh$/i.test(attributes["http-equiv"] ?? ""))
		out.push(["content", REFRESH.exec(attributes.content ?? "")?.[1] ?? ""]);
	if ("style" in attributes)
		for (const { address } of readCss(attributes.style))
			out.push(["style", address]);
	return out;
}

function judgeScriptText(path, text, firstLine, findings) {
	for (const match of text.matchAll(SCRIPT_ADDRESS))
		findings.push(
			`${path}:${firstLine + lineOf(text, match.index) - 1}: loads ${shown(match[0].replace(/\s+/g, " "))} from another host`,
		);
}

function judgeMarkup(file, tree, findings) {
	for (const node of walk(tree)) {
		if (node.type === "text" && node.parent?.name === "style") {
			for (const { address, index } of cssAddresses(node.text))
				if (isForeign(address))
					findings.push(
						`${file.path}:${node.line + lineOf(node.text, index) - 1}: a style loads ${shown(address)} from another host`,
					);
		}
		if (node.type === "text" && node.parent?.name === "script") {
			const type = (node.parent.attributes.type ?? "").toLowerCase();
			if (type === IMPORT_MAP)
				for (const match of node.text.matchAll(IMPORT_MAP_ADDRESS))
					findings.push(
						`${file.path}:${node.line + lineOf(node.text, match.index) - 1}: an import map loads ${shown(match[0])} from another host`,
					);
			else if (SCRIPT_TYPES.has(type))
				judgeScriptText(file.path, node.text, node.line, findings);
		}
		if (node.type !== "element") continue;
		for (const [attribute, address] of loadsOf(node))
			if (isForeign(address))
				findings.push(
					`${file.path}:${node.line}: <${node.name}> ${attribute} loads ${shown(address.trim())} from another host`,
				);
		for (const [attribute, value] of Object.entries(node.attributes))
			if (EVENT_ATTRIBUTE.test(attribute))
				judgeScriptText(file.path, value, node.line, findings);
	}
}

function judgeStylesheet(file, findings) {
	for (const { address, index } of cssAddresses(file.text))
		if (isForeign(address))
			findings.push(
				`${file.path}:${lineOf(file.text, index)}: loads ${shown(address)} from another host`,
			);
}

function judgeAddress(where, address, findings) {
	if (isRootAddress(address))
		findings.push(
			`${where}: root path ${shown(address)}; use a relative address`,
		);
}

function literalToken(token) {
	while (
		token?.kind === "group" &&
		token.value === "(" &&
		token.children.length === 1
	)
		[token] = token.children;
	return token?.kind === "text" && token.slots.length === 0 ? token : undefined;
}

const literal = (token) => {
	const text = literalToken(token);
	return text && decodedLiteral(text.pieces[0].value);
};

function* scriptSequences(tokens) {
	yield tokens;
	for (const token of tokens) {
		if (token.children) yield* scriptSequences(token.children);
		for (const slot of token.slots ?? []) yield* scriptSequences(slot.tokens);
	}
}

function importedAddress(tokens, index) {
	const next = tokens[index + 1];
	if (tokens[index].value === "import") {
		if (next?.value === "(") return next.children[0];
		if (next?.kind === "text") return next;
	}
	for (let at = index + 1; at < tokens.length; at++) {
		const token = tokens[at];
		if (token.kind === "code" && token.value === "from") return tokens[at + 1];
		if (
			token.kind === "text" ||
			[";", ".", "import", "export"].includes(token.value)
		)
			break;
	}
}

function propertyValues(object, name) {
	if (object?.value !== "{") return [];
	return object.children.flatMap((token, index, members) =>
		(literal(token) ?? token.value) === name &&
		members[index + 1]?.value === ":"
			? [members[index + 2]]
			: [],
	);
}

// An escape may add a newline or consume one; only its original spelling owns the location.
function decodedValue(raw, decodeValue, at) {
	const escapes = [];
	let shift = 0;
	const text = decodeValue(raw, (index, spelling, value) => {
		const start = index - shift,
			end = start + value.length;
		shift += spelling.length - value.length;
		escapes.push({ index, start, end, shift });
	});
	return {
		text,
		at(index) {
			let offset = 0;
			for (const spelling of escapes) {
				if (index < spelling.start) break;
				if (index < spelling.end) return at(spelling.index);
				offset = spelling.shift;
			}
			return at(index + offset);
		},
	};
}

function inspectDecoded(raw, decodeValue, at, inspect) {
	const value = decodedValue(raw, decodeValue, at);
	inspect(value.text, value.at);
	return value;
}

function inspectRemainder(text, ranges, at, inspect) {
	let start = 0;
	for (const [from, to] of ranges.sort((left, right) => left[0] - right[0])) {
		if (from > start)
			inspect(text.slice(start, from), (index) => at(start + index));
		start = Math.max(start, to);
	}
	inspect(text.slice(start), (index) => at(start + index));
}

function judgeDeliveredScript(text, at, where, inspect, findings) {
	const location = (token) => {
		const piece = token.pieces[0];
		return where(
			decodedValue(piece.value, decodedLiteral, (index) =>
				at(piece.start + index),
			).at(0),
		);
	};
	const rootOf = (token) => {
		const address = literal(token);
		if (address !== undefined)
			judgeAddress(location(literalToken(token)), address, findings);
	};
	const script = lexemes(text, (comment, _line, start) =>
		inspect(comment, (index) => at(start + index)),
	);
	for (const tokens of scriptSequences(script)) {
		for (const [index, token] of tokens.entries()) {
			if (token.kind === "text")
				for (const piece of token.pieces)
					inspectDecoded(
						piece.value,
						decodedLiteral,
						(index) => at(piece.start + index),
						inspect,
					);
			if (token.kind !== "code") continue;
			const next = tokens[index + 1];
			const property = tokens[index - 1]?.value === ".";
			if (!property && (token.value === "import" || token.value === "export")) {
				const specifier = importedAddress(tokens, index);
				const address = literal(specifier);
				if (address !== undefined) {
					if (isBareSpecifier(address))
						findings.push(
							`${location(literalToken(specifier))}: bare package specifier ${shown(address)}; keep packages out of delivered files`,
						);
					else
						judgeAddress(location(literalToken(specifier)), address, findings);
				}
			}
			if (
				property &&
				RESOURCE_ATTRIBUTES.has(token.value) &&
				next?.value === "="
			)
				rootOf(tokens[index + 2]);
			if (next?.value !== "(") continue;
			const args = next.children;
			if (RESOURCE_CALLS.has(token.value)) rootOf(args[0]);
			if (token.value === "importScripts") for (const arg of args) rootOf(arg);
			if (
				token.value === "setAttribute" &&
				RESOURCE_ATTRIBUTES.has(literal(args[0]))
			)
				rootOf(args[2]);
			if (property && tokens[index - 2]?.value === "parts") {
				if (token.value === "start")
					for (const base of propertyValues(args[0], "base")) rootOf(base);
				if (token.value === "declare" && args[0]?.value === "[") {
					for (const object of args[0].children)
						for (const file of propertyValues(object, "file")) rootOf(file);
				}
			}
		}
	}
}

// The value of an import string or the argument of a CSS url function is an address.
function deliveredCssAddresses(tokens) {
	tokens = tokens.filter((match) => !/^\s|^\/\*/.test(match[0]));
	const addresses = [];
	const quoted = (token) => /^['"]/.test(token?.[0] ?? "");
	const addressAt = (start, end) => ({ index: start, end });
	for (const [index, token] of tokens.entries()) {
		const next = tokens[index + 1];
		const keyword = decodedCss(token[0]).toLowerCase();
		if (token[0].startsWith("@") && keyword === "@import" && quoted(next)) {
			addresses.push(
				addressAt(next.index + 1, next.index + next[0].length - 1),
			);
		} else if (
			keyword === "url" &&
			next?.[0] === "(" &&
			token.index + token[0].length === next.index
		) {
			const first = tokens[index + 2];
			if (!first) continue;
			if (quoted(first))
				addresses.push(
					addressAt(first.index + 1, first.index + first[0].length - 1),
				);
			else {
				const close = tokens.findIndex(
					(part, at) => at > index + 1 && part[0] === ")",
				);
				if (close >= 0)
					addresses.push(addressAt(first.index, tokens[close].index));
			}
		}
	}
	return addresses;
}

function judgeDeliveredCss(
	text,
	at,
	where,
	inspect,
	findings,
	addressLocation = (index) => where(at(index)),
) {
	const tokens = [...text.matchAll(CSS_TOKEN)];
	const ranges = [];
	for (const { index, end } of deliveredCssAddresses(tokens)) {
		ranges.push([index, end]);
		const value = inspectDecoded(
			text.slice(index, end),
			decodedCss,
			(offset) => at(index + offset),
			inspect,
		);
		judgeAddress(addressLocation(index), value.text.trim(), findings);
	}
	for (const token of tokens) {
		const start = token.index;
		const end = start + token[0].length;
		const quoted = /^['"]/.test(token[0]);
		if (ranges.some(([from, to]) => start < to && end > from)) continue;
		if (quoted || (!token[0].startsWith("/*") && token[0].includes("\\"))) {
			const from = start + Number(quoted);
			const to = end - Number(quoted);
			ranges.push([from, to]);
			inspectDecoded(
				text.slice(from, to),
				decodedCss,
				(index) => at(from + index),
				inspect,
			);
		}
	}
	inspectRemainder(text, ranges, at, inspect);
}

function judgeDeliveredJson(
	text,
	at,
	where,
	inspect,
	findings,
	addressProperty,
) {
	const ranges = [];
	for (const tokens of scriptSequences(lexemes(text))) {
		for (const [index, token] of tokens.entries()) {
			if (token.kind !== "text") continue;
			const piece = token.pieces[0];
			const value = inspectDecoded(
				piece.value,
				decodedLiteral,
				(index) => at(piece.start + index),
				inspect,
			);
			ranges.push([piece.start, piece.start + piece.value.length]);
			if (
				tokens[index - 1]?.value === ":" &&
				(addressProperty === "*" ||
					(addressProperty &&
						(literal(tokens[index - 2]) ?? tokens[index - 2]?.value) ===
							addressProperty))
			) {
				judgeAddress(where(at(piece.start)), value.text, findings);
			}
		}
	}
	inspectRemainder(text, ranges, at, inspect);
}

function judgeDeliveredMarkup(text, tree, where, inspect, findings) {
	const ranges = [];
	for (const node of walk(tree)) {
		if (node.type === "text") {
			const at = (index) => node.start + index;
			ranges.push([node.start, node.end]);
			if (node.parent?.name === "style")
				judgeDeliveredCss(node.text, at, where, inspect, findings);
			else if (node.parent?.name === "script") {
				const type = (node.parent.attributes.type ?? "").toLowerCase();
				if (SCRIPT_TYPES.has(type))
					judgeDeliveredScript(node.text, at, where, inspect, findings);
				else if (type === IMPORT_MAP || type.includes("json"))
					judgeDeliveredJson(
						node.text,
						at,
						where,
						inspect,
						findings,
						type === IMPORT_MAP ? "*" : undefined,
					);
				else inspect(node.text, at);
			} else
				inspectDecoded(text.slice(node.start, node.end), decode, at, inspect);
		}
		if (node.type !== "element") continue;
		const atAttribute = (attribute) =>
			where(node.attributeLocations[attribute].nameStart);
		for (const [attribute, address] of loadsOf(node, () => [])) {
			if (attribute !== "href")
				judgeAddress(atAttribute(attribute), address, findings);
		}
		for (const attribute of ["href", "data-loader", "data-base"])
			if (attribute in node.attributes)
				judgeAddress(
					atAttribute(attribute),
					node.attributes[attribute],
					findings,
				);
		for (const attribute of Object.keys(node.attributes)) {
			const { start, end, nameStart } = node.attributeLocations[attribute];
			ranges.push([start, end]);
			const value = decodedValue(
				text.slice(start, end),
				decode,
				(index) => start + index,
			);
			if (EVENT_ATTRIBUTE.test(attribute))
				judgeDeliveredScript(value.text, value.at, where, inspect, findings);
			else if (attribute === "style")
				judgeDeliveredCss(value.text, value.at, where, inspect, findings, () =>
					where(nameStart),
				);
			else inspect(value.text, value.at);
		}
	}
	inspectRemainder(text, ranges, (index) => index, inspect);
}

export function judgeDelivered({ site, pages, assets = [] }) {
	const findings = [];
	for (const file of [...pages, ...assets]) {
		const path = `${site}: ${file.path}`;
		const where = (index) => `${path}:${lineOf(file.text, index)}`;
		const packages = new Set();
		const packageFinding = (index) => {
			if (packages.has(index)) return;
			packages.add(index);
			findings.push(
				`${where(index)}: names node_modules; keep packages out of delivered files`,
			);
		};
		const inspect = (text, at) => {
			for (const match of text.matchAll(PACKAGE_FOLDER))
				packageFinding(at(match.index));
			for (const match of text.matchAll(MACHINE_PATH))
				findings.push(
					`${where(at(match.index))}: machine path ${shown(match[0])}; keep machine folders out of delivered files`,
				);
		};
		const at = (index) => index;
		// The name itself is forbidden even in a comment or a code token, not just in a decoded value.
		for (const match of file.text.matchAll(PACKAGE_FOLDER))
			packageFinding(match.index);
		if (["html", "svg", "xml"].includes(file.kind))
			judgeDeliveredMarkup(
				file.text,
				file.tree ?? parse(file.text),
				where,
				inspect,
				findings,
			);
		else if (file.kind === "js" || file.kind === "mjs")
			judgeDeliveredScript(file.text, at, where, inspect, findings);
		else if (file.kind === "css")
			judgeDeliveredCss(file.text, at, where, inspect, findings);
		else if (["json", "webmanifest"].includes(file.kind))
			judgeDeliveredJson(
				file.text,
				at,
				where,
				inspect,
				findings,
				file.path.endsWith("/parts.json") ? "file" : undefined,
			);
		else inspect(file.text, at);
	}
	return {
		findings,
		counts: { "delivery files": pages.length + assets.length },
	};
}

// a node (a text node by its place, an element by itself) a reader may see: in no head, template, fallback or sprite definition
const isShown = (node) =>
	![...lineage(node.type === "text" ? node.parent : node)].some((ancestor) =>
		NOT_SHOWN.has(ancestor.name),
	);

// the block element a text node belongs to: the nearest ancestor that is no inline element
function blockOf(node) {
	for (const ancestor of lineage(node.parent))
		if (!INLINE.has(ancestor.name)) return ancestor;
	return null;
}

function judgeChoice(page, node, context, findings) {
	const ref = node.attributes["data-choice-from"];
	const where = `${page.path}:${node.line}: <${node.name}> data-choice-from="${ref}"`;
	const parsed = parseRef(ref);
	if (parsed.error) {
		findings.push(`${where} ${parsed.error}`);
		return;
	}
	if (!CHOICE_PATH.test(parsed.path)) {
		findings.push(
			`${where} names no choice: its path does not end in choices[...], wrong_choices[...] or answer`,
		);
		return;
	}
	const found = context.resolve(ref);
	if (!found.found) {
		findings.push(`${where} names no choice of the data: ${found.why}`);
		return;
	}
	const holder = [...lineage(node.parent)].find(
		(ancestor) => "data-choices-from" in ancestor.attributes,
	);
	if (!holder) return;
	const question = parseRef(holder.attributes["data-choices-from"]);
	const under =
		!question.error &&
		question.file === parsed.file &&
		(parsed.path.startsWith(`${question.path}.`) ||
			parsed.path.startsWith(`${question.path}[`));
	if (!under)
		findings.push(
			`${where} lies in data-choices-from="${holder.attributes["data-choices-from"]}" and is no choice of that question or card`,
		);
}

// what a question or a card shows as a choice must each carry the mark, itself or in an element above it inside the container
function judgeChoices(page, container, findings) {
	const reference = container.attributes["data-choices-from"];
	const members = [...walk(container)].filter(
		(member) => member.type === "element",
	);
	if (!members.some((member) => "data-choice-from" in member.attributes))
		findings.push(
			`${page.path}:${container.line}: <${container.name}> data-choices-from="${reference}" shows no element marked data-choice-from`,
		);
	for (const member of members) {
		if (!CHOICE_ELEMENTS.has(member.name)) continue;
		const marked = [...lineage(member)].some(
			(ancestor) => "data-choice-from" in ancestor.attributes,
		);
		if (!marked)
			findings.push(
				`${page.path}:${member.line}: <${member.name}> inside data-choices-from="${reference}" carries no data-choice-from: a choice with no source`,
			);
	}
}

function judgePrice(page, findings) {
	const blocks = new Map();
	for (const node of walk(page.tree)) {
		if (node.type === "element") {
			if (!isShown(node)) continue;
			for (const attribute of TEXT_ATTRIBUTES) {
				if (
					attribute in node.attributes &&
					PRICE.test(node.attributes[attribute])
				)
					findings.push(
						`${page.path}:${node.line}: <${node.name}> ${attribute}="${shown(node.attributes[attribute])}" holds a price`,
					);
			}
			continue;
		}
		if (isCode(node) || node.parent.name === "style" || !isShown(node))
			continue;
		const owner = [...lineage(node.parent)].find((ancestor) =>
			MARKS.some((mark) => mark in ancestor.attributes),
		);
		if (owner && "data-field" in owner.attributes) continue;
		const block = blockOf(node);
		const group = blocks.get(block) ?? { line: node.line, text: "" };
		group.text += node.text;
		blocks.set(block, group);
	}
	let scanned = 0;
	for (const { line, text } of blocks.values()) {
		const collapsed = collapse(text);
		if (collapsed === "") continue;
		scanned++;
		if (PRICE.test(collapsed))
			findings.push(
				`${page.path}:${line}: the text "${shown(collapsed)}" holds a price`,
			);
	}
	return scanned;
}

export function judge({ pages, assets = [], context }) {
	const findings = [];
	let scannedTexts = 0;
	let shownChoices = 0;
	for (const page of pages) {
		judgeMarkup(page, page.tree, findings);
		judgeSoupReference(page, findings);
		scannedTexts += judgePrice(page, findings);
		for (const node of walk(page.tree)) {
			if (node.type !== "element") continue;
			if ("data-choices-from" in node.attributes)
				judgeChoices(page, node, findings);
			if (!("data-choice-from" in node.attributes)) continue;
			shownChoices++;
			judgeChoice(page, node, context, findings);
		}
	}
	for (const file of assets) {
		if (file.kind === "css") judgeStylesheet(file, findings);
		else if (file.kind === "js")
			judgeScriptText(file.path, file.text, 1, findings);
		else if (file.kind === "svg") judgeMarkup(file, parse(file.text), findings);
	}
	const targets = judgeTargets(pages, assets, findings);
	return {
		findings,
		counts: {
			"scanned files": pages.length + assets.length,
			"scanned texts": scannedTexts,
			"shown choices": shownChoices,
			targets: targets,
		},
	};
}
