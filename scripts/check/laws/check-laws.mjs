// Judge delivered markup and resource values using only the supplied record resolver.
import {
	parseHtml,
	listMarkupNodes,
	readAncestors,
	resolveCollapsedText,
	parseHtmlEntities,
} from "../../../src/shared/build/html.mjs";
import {
	isCode,
	isExecutableScriptType,
	readInlineScriptBody,
} from "../../shared/delivery/markup-evidence.mjs";
import {
	parseCssValue,
	parseLiteralValue,
	parseLexemes,
} from "../../shared/syntax/read-lexemes.mjs";
import { checkSoupReference } from "./check-soup-reference.mjs";
import { checkTargets } from "./check-targets.mjs";
import {
	formatDiagnosticText,
	countLineNumber,
} from "../../shared/delivery/diagnostics.mjs";
import { readLogicalScriptAddress } from "../../shared/delivery/script-addresses.mjs";

const NON_BARE_IMPORT_PREFIX = /^(?:\.{1,2}\/|\/|[a-z][a-z\d+.-]*:)/i;
const META_REFRESH = /^refresh$/i;
const CSS_TRIVIA_PREFIX = /^\s|^\/\*/;
const LEADING_QUOTE = /^['"]/;

const MARKS = ["data-label", "data-field", "data-supplement"];
const HIDDEN_ELEMENTS = new Set([
	"head",
	"template",
	"noscript",
	"defs",
	"symbol",
]);
const INLINE_ELEMENTS = new Set([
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
// biome-ignore lint/security/noSecrets: Pattern for public currency symbols.
const CURRENCY_SYMBOL = "[$\u20ac\u00a3\u00a5\u20b9\u20bd\u00a2]";
// biome-ignore lint/security/noSecrets: Pattern for public currency codes.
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
const FOREIGN = "(?:(?:https?|wss?|ftp):)?//";
const FOREIGN_ADDRESS = new RegExp(`^(?:${FOREIGN}|(?:https?|wss?|ftp):)`, "i");
const IGNORED_IN_ADDRESS = /[\t\n\r]/g;
// biome-ignore lint/suspicious/noControlCharactersInRegex: URL parsing strips leading ASCII controls and spaces.
const BEFORE_ADDRESS = /^[\u0000-\u0020]+/;
const BACKSLASH = /\\/g;
// The d flag locates the address itself, which may sit on a later line than its opening.
const CSS_ADDRESSES = [
	/url\(\s*['"]?\s*([^'")\s]+)/dgi,
	/@import\s+(?:url\(\s*)?['"]?\s*([^'")\s;]+)/dgi,
];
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
const IMPORT_MAP = "importmap";
const LOADING_ATTRIBUTES = ["src", "poster", "data", "action", "formaction"];
const DRAWING_LOADERS = new Set(["use", "image", "feimage", "script"]);
const REFRESH = /url\s*=\s*(\S+)/i;
const EVENT_ATTRIBUTE = /^on[a-z]+$/;
const WHITE_SPACE = /\s+/;
// Pages need relative resource addresses to work from a file or from a host subfolder.
const PACKAGE_FOLDER = /\bnode_modules\b/g;
const MACHINE_PATH =
	/(?<![\w./\\<-])(?:\/(?:Users|home|private|tmp|var|opt|etc|usr|bin|sbin|System|Library|Volumes|Applications|run|dev|proc|sys|mnt|media|root|boot|srv)(?:[/\\][^\s'"`<>)]*|(?=$|[\s'"`<>,;:!?)}\]]|\.(?:\s|$)))|(?:[a-z]:[/\\]|~\/|file:\/\/\/(?=[^\s'"<>/]))[^\s'"`<>)]*)/gi;
const ROOT_ADDRESS = /^\/(?!\/)/;
const PART_LIST_ATTRIBUTE = "data-part-list";
const BOARD_VIEWS_ATTRIBUTE = "data-board-views";
const DEFERRED_SCRIPT_ATTRIBUTES = [PART_LIST_ATTRIBUTE, BOARD_VIEWS_ATTRIBUTE];
const DELIVERY_PROJECT_URL = new URL("https://delivery.invalid/project/");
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
const isBareSpecifier = (address) => !NON_BARE_IMPORT_PREFIX.test(address);

const parseCssAddresses = (text, patterns = CSS_ADDRESSES) =>
	patterns.flatMap((pattern) =>
		[...text.matchAll(pattern)].map((match) => ({
			address: match[1],
			index: match.indices[1][0],
		})),
	);
// An address ends at white space, so a comma inside it belongs to it; a trailing comma or a comma after the descriptors ends the candidate.
const SOURCE_SET_ADDRESS = /[\s,]*(\S+)/y;
const TRAILING_COMMAS = /,+$/;
const skipDescriptors = (value, from) => {
	let depth = 0;

	for (let at = from; at < value.length; at++) {
		if (value[at] === "(") depth++;
		else if (value[at] === ")") depth = Math.max(0, depth - 1);
		else if (value[at] === "," && depth === 0) return at + 1;
	}

	return value.length;
};
const parseSourceSet = (value) => {
	const addresses = [];

	SOURCE_SET_ADDRESS.lastIndex = 0;
	let match = SOURCE_SET_ADDRESS.exec(value);

	while (match) {
		const address = match[1].replace(TRAILING_COMMAS, "");

		if (address) addresses.push(address);
		if (address === match[1])
			SOURCE_SET_ADDRESS.lastIndex = skipDescriptors(
				value,
				SOURCE_SET_ADDRESS.lastIndex,
			);
		match = SOURCE_SET_ADDRESS.exec(value);
	}

	return addresses;
};

const readSourceAttributeLoads = (attributes) => {
	const loads = [];

	for (const name of LOADING_ATTRIBUTES)
		if (name in attributes) loads.push([name, attributes[name]]);
	for (const name of ["srcset", "imagesrcset"])
		if (name in attributes)
			for (const address of parseSourceSet(attributes[name]))
				loads.push([name, address]);
	if ("ping" in attributes)
		for (const address of attributes.ping.split(WHITE_SPACE))
			loads.push(["ping", address]);

	return loads;
};

const isLoadingLink = (node) => {
	if (!(node.name === "link" && "href" in node.attributes)) return false;

	const relations = (node.attributes.rel ?? "")
		.toLowerCase()
		.split(WHITE_SPACE)
		.filter(Boolean);

	return (
		relations.length === 0 ||
		!relations.every((relation) => LINK_DECLARES.has(relation))
	);
};

const readNodeLoads = (node, readCss = parseCssAddresses) => {
	const { attributes } = node;
	const loads = readSourceAttributeLoads(attributes);

	if ((node.name === "base" && "href" in attributes) || isLoadingLink(node))
		loads.push(["href", attributes.href]);
	if (DRAWING_LOADERS.has(node.name))
		for (const name of ["href", "xlink:href"])
			if (name in attributes) loads.push([name, attributes[name]]);
	if (node.name === "meta" && META_REFRESH.test(attributes["http-equiv"] ?? ""))
		loads.push(["content", REFRESH.exec(attributes.content ?? "")?.[1] ?? ""]);
	if ("style" in attributes)
		for (const { address } of readCss(attributes.style))
			loads.push(["style", address]);

	return loads;
};

const checkScriptText = (path, text, { firstLine, findings }) => {
	for (const match of text.matchAll(SCRIPT_ADDRESS))
		findings.push(
			`${path}:${firstLine + countLineNumber(text, match.index) - 1}: loads ${formatDiagnosticText(match[0].replace(/\s+/g, " "))} from another host`,
		);
};

const checkInlineLoads = (file, node, findings) => {
	if (node.type === "text" && node.parent?.name === "style") {
		for (const { address, index } of parseCssAddresses(node.text))
			if (isForeign(address))
				findings.push(
					`${file.path}:${node.line + countLineNumber(node.text, index) - 1}: a style loads ${formatDiagnosticText(address)} from another host`,
				);
	}

	const body = readInlineScriptBody(node);

	if (body) {
		const type = body.type.toLowerCase();
		if (type === IMPORT_MAP)
			for (const match of node.text.matchAll(IMPORT_MAP_ADDRESS))
				findings.push(
					`${file.path}:${node.line + countLineNumber(node.text, match.index) - 1}: an import map loads ${formatDiagnosticText(match[0])} from another host`,
				);
		else if (isExecutableScriptType(type))
			checkScriptText(file.path, body.text, { firstLine: body.line, findings });
	}
};

const checkElementLoads = (file, node, findings) => {
	for (const [attribute, address] of readNodeLoads(node))
		if (isForeign(address))
			findings.push(
				`${file.path}:${node.line}: <${node.name}> ${attribute} loads ${formatDiagnosticText(address.trim())} from another host`,
			);
	for (const [attribute, value] of Object.entries(node.attributes))
		if (EVENT_ATTRIBUTE.test(attribute))
			checkScriptText(file.path, value, { firstLine: node.line, findings });
};

const checkMarkup = (file, tree, findings) => {
	for (const node of listMarkupNodes(tree)) {
		checkInlineLoads(file, node, findings);
		if (node.type === "element") checkElementLoads(file, node, findings);
	}
};

const checkStylesheet = (file, findings) => {
	for (const { address, index } of parseCssAddresses(file.text))
		if (isForeign(address))
			findings.push(
				`${file.path}:${countLineNumber(file.text, index)}: loads ${formatDiagnosticText(address)} from another host`,
			);
};

const checkAddress = (where, address, findings) => {
	if (isRootAddress(address))
		findings.push(
			`${where}: root path ${formatDiagnosticText(address)}; use a relative address`,
		);
};

const isLiteralToken = (token) => {
	let currentToken = token;

	while (
		currentToken?.kind === "group" &&
		currentToken.value === "(" &&
		currentToken.children.length === 1
	)
		[currentToken] = currentToken.children;

	return currentToken?.kind === "text" && currentToken.slots.length === 0
		? currentToken
		: undefined;
};

const readLiteralValue = (token) => {
	const text = isLiteralToken(token);

	return text && parseLiteralValue(text.pieces[0].value);
};

function* readScriptSequences(tokens) {
	yield tokens;
	for (const token of tokens) {
		if (token.children) yield* readScriptSequences(token.children);
		for (const slot of token.slots ?? [])
			yield* readScriptSequences(slot.tokens);
	}
}

const readImportedAddress = (tokens, index) => {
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
};

const readPropertyValues = (object, name) => {
	if (object?.value !== "{") return [];

	return object.children.flatMap((token, index, members) =>
		(readLiteralValue(token) ?? token.value) === name &&
		members[index + 1]?.value === ":"
			? [members[index + 2]]
			: [],
	);
};

// Use source locations for decoded escapes so the finding points to the exact spelling.
const resolveDecodedValue = (raw, decodeValue, at) => {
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
		readOffset(index) {
			let offset = 0;

			for (const spelling of escapes) {
				if (index < spelling.start) break;
				if (index < spelling.end) return at(spelling.index);
				offset = spelling.shift;
			}

			return at(index + offset);
		},
	};
};

const checkDecoded = (raw, decodeValue, { readAddress: at, inspect }) => {
	const value = resolveDecodedValue(raw, decodeValue, at);

	inspect(value.text, value.readOffset);

	return value;
};

const checkRemainder = (text, ranges, { readAddress: at, inspect }) => {
	let start = 0;

	for (const [from, to] of ranges.sort((left, right) => left[0] - right[0])) {
		const segmentStart = start;

		if (from > segmentStart)
			inspect(text.slice(segmentStart, from), (index) =>
				at(segmentStart + index),
			);
		start = Math.max(start, to);
	}
	inspect(text.slice(start), (index) => at(start + index));
};

const checkImportSpecifier = (
	tokens,
	index,
	{ readTokenLocation, findings },
) => {
	const specifier = readImportedAddress(tokens, index);
	const address = readLiteralValue(specifier);

	if (address !== undefined) {
		if (isBareSpecifier(address))
			findings.push(
				`${readTokenLocation(isLiteralToken(specifier))}: bare package specifier ${formatDiagnosticText(address)}; keep packages out of delivered files`,
			);
		else
			checkAddress(
				readTokenLocation(isLiteralToken(specifier)),
				address,
				findings,
			);
	}
};

const checkPartResourceCall = (token, args, readTokenRoot) => {
	if (token.value === "start")
		for (const base of readPropertyValues(args[0], "base")) readTokenRoot(base);
	if (token.value === "declare" && args[0]?.value === "[") {
		for (const object of args[0].children)
			for (const file of readPropertyValues(object, "file"))
				readTokenRoot(file);
	}
};

const checkScriptResourceCalls = (
	tokens,
	index,
	{ isProperty, next, readTokenRoot },
) => {
	if (next?.value !== "(") return;

	const token = tokens[index];

	const args = next.children;

	if (RESOURCE_CALLS.has(token.value)) readTokenRoot(args[0]);
	if (token.value === "importScripts")
		for (const arg of args) readTokenRoot(arg);
	if (
		token.value === "setAttribute" &&
		RESOURCE_ATTRIBUTES.has(readLiteralValue(args[0])?.toLowerCase())
	)
		readTokenRoot(args[2]);
	if (isProperty && tokens[index - 2]?.value === "parts")
		checkPartResourceCall(token, args, readTokenRoot);
};

const checkDeliveredScriptToken = (
	tokens,
	index,
	{ readTokenLocation, readTokenRoot, findings },
) => {
	const token = tokens[index];
	const next = tokens[index + 1];
	const isProperty = tokens[index - 1]?.value === ".";

	if (!isProperty && (token.value === "import" || token.value === "export"))
		checkImportSpecifier(tokens, index, { readTokenLocation, findings });
	if (isProperty && RESOURCE_ATTRIBUTES.has(token.value) && next?.value === "=")
		readTokenRoot(tokens[index + 2]);
	checkScriptResourceCalls(tokens, index, { isProperty, next, readTokenRoot });
};

const MARKUP_OPENING = /<[a-z]/i;
const ADDRESS_ATTRIBUTES = [
	"href",
	"data-loader",
	"data-base",
	...DEFERRED_SCRIPT_ATTRIBUTES,
];

// A page script may build markup from a string; its attributes load like those of the page.
const checkAttributeAddresses = (node, { readLocation, findings }) => {
	for (const [attribute, address] of readNodeLoads(node, () => [])) {
		if (attribute !== "href")
			checkAddress(readLocation(attribute), address, findings);
	}
	for (const attribute of ADDRESS_ATTRIBUTES)
		if (attribute in node.attributes)
			checkAddress(
				readLocation(attribute),
				node.attributes[attribute],
				findings,
			);
};

const checkScriptStringMarkup = (value, { where, findings }) => {
	if (!MARKUP_OPENING.test(value.text)) return;
	for (const node of listMarkupNodes(parseHtml(value.text)))
		if (node.type === "element")
			checkAttributeAddresses(node, {
				readLocation: (attribute) =>
					where(value.readOffset(node.attributeLocations[attribute].nameStart)),
				findings,
			});
};

const checkDecodedScriptToken = (token, { at, where, inspect, findings }) => {
	if (token.kind === "text")
		for (const piece of token.pieces) {
			const value = checkDecoded(piece.value, parseLiteralValue, {
				readAddress: (scriptOffset) => at(piece.start + scriptOffset),
				inspect,
			});

			checkScriptStringMarkup(value, { where, findings });
		}
};

const checkDeliveredScript = (text, { at, where, inspect, findings }) => {
	const readTokenLocation = (token) => {
		const piece = token.pieces[0];

		return where(
			resolveDecodedValue(piece.value, parseLiteralValue, (index) =>
				at(piece.start + index),
			).readOffset(0),
		);
	};
	const readTokenRoot = (token) => {
		const address = readLiteralValue(token);

		if (address !== undefined)
			checkAddress(readTokenLocation(isLiteralToken(token)), address, findings);
	};
	const script = parseLexemes(text, (comment, _line, start) =>
		inspect(comment, (index) => at(start + index)),
	);

	for (const tokens of readScriptSequences(script)) {
		for (const [index, token] of tokens.entries()) {
			if (token.kind === "text")
				checkDecodedScriptToken(token, { at, where, inspect, findings });
			if (token.kind === "code")
				checkDeliveredScriptToken(tokens, index, {
					readTokenLocation,
					readTokenRoot,
					findings,
				});
		}
	}
};

const parseDeliveredCssAddresses = (tokens) => {
	const filteredTokens = tokens.filter(
		(match) => !CSS_TRIVIA_PREFIX.test(match[0]),
	);

	const addresses = [];
	const isQuotedToken = (token) => LEADING_QUOTE.test(token?.[0] ?? "");
	const resolveAddressRange = (start, end) => ({ index: start, end });

	for (const [index, token] of filteredTokens.entries()) {
		const next = filteredTokens[index + 1];
		const keyword = parseCssValue(token[0]).toLowerCase();
		if (
			token[0].startsWith("@") &&
			keyword === "@import" &&
			isQuotedToken(next)
		) {
			addresses.push(
				resolveAddressRange(next.index + 1, next.index + next[0].length - 1),
			);
		} else if (
			keyword === "url" &&
			next?.[0] === "(" &&
			token.index + token[0].length === next.index
		) {
			const first = filteredTokens[index + 2];
			if (!first) continue;
			if (isQuotedToken(first))
				addresses.push(
					resolveAddressRange(
						first.index + 1,
						first.index + first[0].length - 1,
					),
				);
			else {
				const close = filteredTokens.findIndex(
					(part, at) => at > index + 1 && part[0] === ")",
				);
				if (close >= 0)
					addresses.push(
						resolveAddressRange(first.index, filteredTokens[close].index),
					);
			}
		}
	}

	return addresses;
};

const checkDeliveredCss = (
	text,
	{
		at,
		where,
		inspect,
		findings,
		resolveAddressLocation = (index) => where(at(index)),
	},
) => {
	const tokens = [...text.matchAll(CSS_TOKEN)];
	const ranges = [];

	for (const { index, end } of parseDeliveredCssAddresses(tokens)) {
		ranges.push([index, end]);
		const value = checkDecoded(text.slice(index, end), parseCssValue, {
			readAddress: (offset) => at(index + offset),
			inspect,
		});
		checkAddress(resolveAddressLocation(index), value.text.trim(), findings);
	}
	for (const token of tokens) {
		const start = token.index;
		const end = start + token[0].length;
		const isQuoted = LEADING_QUOTE.test(token[0]);
		if (ranges.some(([from, to]) => start < to && end > from)) continue;
		if (isQuoted || (!token[0].startsWith("/*") && token[0].includes("\\"))) {
			const from = start + Number(isQuoted);
			const to = end - Number(isQuoted);
			ranges.push([from, to]);
			checkDecoded(text.slice(from, to), parseCssValue, {
				readAddress: (index) => at(from + index),
				inspect,
			});
		}
	}
	checkRemainder(text, ranges, { readAddress: at, inspect });
};

const checkDeliveredJson = (
	text,
	{ at, where, inspect, findings, addressProperty },
) => {
	const ranges = [];

	for (const tokens of readScriptSequences(parseLexemes(text))) {
		for (const [index, token] of tokens.entries()) {
			if (token.kind !== "text") continue;
			const piece = token.pieces[0];
			const value = checkDecoded(piece.value, parseLiteralValue, {
				readAddress: (textOffset) => at(piece.start + textOffset),
				inspect,
			});
			ranges.push([piece.start, piece.start + piece.value.length]);
			if (
				tokens[index - 1]?.value === ":" &&
				(addressProperty === "*" ||
					(addressProperty &&
						(readLiteralValue(tokens[index - 2]) ??
							tokens[index - 2]?.value) === addressProperty))
			) {
				checkAddress(where(at(piece.start)), value.text, findings);
			}
		}
	}
	checkRemainder(text, ranges, { readAddress: at, inspect });
};

const checkDeliveredText = (
	text,
	node,
	{ ranges, where, inspect, findings },
) => {
	const resolveSourceOffset = (index) => node.start + index;

	ranges.push([node.start, node.end]);
	if (node.parent?.name === "style")
		checkDeliveredCss(node.text, {
			at: resolveSourceOffset,
			where,
			inspect,
			findings,
		});
	else if (node.parent?.name === "script") {
		const type = (node.parent.attributes.type ?? "").toLowerCase();
		if (isExecutableScriptType(type))
			checkDeliveredScript(node.text, {
				at: resolveSourceOffset,
				where,
				inspect,
				findings,
			});
		else if (type === IMPORT_MAP || type.includes("json"))
			checkDeliveredJson(node.text, {
				at: resolveSourceOffset,
				where,
				inspect,
				findings,
				addressProperty: type === IMPORT_MAP ? "*" : undefined,
			});
		else inspect(node.text, resolveSourceOffset);
	} else
		checkDecoded(text.slice(node.start, node.end), parseHtmlEntities, {
			readAddress: resolveSourceOffset,
			inspect,
		});
};

const checkDeliveredAttributes = (
	text,
	node,
	{ ranges, where, inspect, findings },
) => {
	const resolveAttributeOffset = (attribute) =>
		where(node.attributeLocations[attribute].nameStart);

	checkAttributeAddresses(node, {
		readLocation: resolveAttributeOffset,
		findings,
	});
	for (const attribute of Object.keys(node.attributes)) {
		const { start, end } = node.attributeLocations[attribute];
		ranges.push([start, end]);
		const value = resolveDecodedValue(
			text.slice(start, end),
			parseHtmlEntities,
			(index) => start + index,
		);
		if (EVENT_ATTRIBUTE.test(attribute))
			checkDeliveredScript(value.text, {
				at: value.readOffset,
				where,
				inspect,
				findings,
			});
		else if (attribute === "style")
			checkDeliveredCss(value.text, {
				at: value.readOffset,
				where,
				inspect,
				findings,
			});
		else inspect(value.text, value.readOffset);
	}
};

const readDeferredScriptPath = (address, { page, prefix }) => {
	if (isForeign(address)) return;

	const resolved = URL.parse(address, page);

	if (
		resolved?.origin === prefix.origin &&
		resolved.pathname.startsWith(prefix.pathname)
	)
		return resolved.pathname.slice(DELIVERY_PROJECT_URL.pathname.length);
};

const checkDeferredScriptPrefix = (node, { page, prefix, where, findings }) => {
	for (const attribute of DEFERRED_SCRIPT_ATTRIBUTES) {
		const address = node.attributes[attribute];

		if (!address || isRootAddress(address)) continue;
		if (!readDeferredScriptPath(address, { page, prefix }))
			findings.push(
				`${where(node.attributeLocations[attribute].nameStart)}: ${attribute} points outside the delivery prefix: ${formatDiagnosticText(address)}`,
			);
	}
};

const checkDeliveredMarkup = (
	text,
	tree,
	{ page, prefix, where, inspect, findings },
) => {
	const ranges = [];
	const evidence = { ranges, where, inspect, findings };

	for (const node of listMarkupNodes(tree)) {
		if (node.type === "text") checkDeliveredText(text, node, evidence);
		if (node.type === "element") {
			checkDeliveredAttributes(text, node, evidence);
			checkDeferredScriptPrefix(node, { page, prefix, where, findings });
		}
	}
	checkRemainder(text, ranges, { readAddress: (index) => index, inspect });
};

const findDeferredScriptConsumer = (
	tree,
	product,
	{ markerId, onDocument },
) => {
	const elements = [...listMarkupNodes(tree)].filter(
		(node) => node.type === "element",
	);
	const root = elements.find((node) => node.name === "html");

	if (!markerId)
		return root?.attributes["data-product"] === product ? root : undefined;

	const marker = elements.find((node) => node.attributes.id === markerId);

	return marker && (onDocument ? root : marker);
};

const checkDeferredScript = (
	node,
	{ attribute, logical },
	{ page, prefix, paths, where, findings },
) => {
	const address = node.attributes[attribute];
	const location = where(node.start);

	if (!address?.trim()) {
		findings.push(`${location}: missing ${attribute} on <${node.name}>`);

		return;
	}
	// The relative-address check reports malformed and out-of-prefix values.
	if (isRootAddress(address)) return;

	const path = readDeferredScriptPath(address, { page, prefix });

	if (path && (readLogicalScriptAddress(path) !== logical || !paths.has(path)))
		findings.push(
			`${location}: ${attribute} must name the delivered ${logical}`,
		);
};

const buildDeferredScriptCheck = ({
	product,
	consumer,
	settings,
	partDelivery,
	distFolder,
}) => {
	const targets = [];

	if (consumer && settings) {
		targets.push({
			attribute: PART_LIST_ATTRIBUTE,
			logical: `${distFolder}/${settings.parts.out}/${partDelivery.scriptIndex}`,
		});
		if (consumer.boardViews)
			targets.push({
				attribute: BOARD_VIEWS_ATTRIBUTE,
				logical: `${distFolder}/${settings.scripts.deferred.out}`,
			});
	}

	return (tree, evidence) => {
		if (!targets.length) return;

		const node = findDeferredScriptConsumer(tree, product, consumer);

		if (node)
			for (const target of targets) checkDeferredScript(node, target, evidence);
	};
};

export const checkDelivered = (
	{ site: product, pages, assets = [] },
	partDelivery,
	{ consumer, distFolder = "dist", settings } = {},
) => {
	const findings = [];
	const paths = new Set(assets.map((asset) => asset.path));
	const prefix = new URL(`${distFolder}/`, DELIVERY_PROJECT_URL);
	const checkPageDeferredScripts = buildDeferredScriptCheck({
		product,
		consumer,
		partDelivery,
		distFolder,
		settings,
	});

	for (const file of [...pages, ...assets]) {
		const path = `${product}: ${file.path}`;
		const resolveSourceLocation = (index) =>
			`${path}:${countLineNumber(file.text, index)}`;
		const packages = new Set();
		const checkPackageMention = (index) => {
			if (packages.has(index)) return;
			packages.add(index);
			findings.push(
				`${resolveSourceLocation(index)}: names node_modules; keep packages out of delivered files`,
			);
		};
		const checkInput = (text, at) => {
			for (const match of text.matchAll(PACKAGE_FOLDER))
				checkPackageMention(at(match.index));
			for (const match of text.matchAll(MACHINE_PATH))
				findings.push(
					`${resolveSourceLocation(at(match.index))}: machine path ${formatDiagnosticText(match[0])}; keep machine folders out of delivered files`,
				);
		};
		const resolveSourceOffset = (index) => index;
		// Delivery names count even where they appear outside a decoded value.
		for (const match of file.text.matchAll(PACKAGE_FOLDER))
			checkPackageMention(match.index);
		if (["html", "svg", "xml"].includes(file.kind)) {
			const tree = file.tree ?? parseHtml(file.text);
			const page = new URL(file.path, DELIVERY_PROJECT_URL);
			const evidence = {
				page,
				prefix,
				where: resolveSourceLocation,
				inspect: checkInput,
				findings,
			};
			checkDeliveredMarkup(file.text, tree, evidence);
			if (file.kind === "html")
				checkPageDeferredScripts(tree, {
					...evidence,
					paths,
				});
		} else if (file.kind === "js" || file.kind === "mjs")
			checkDeliveredScript(file.text, {
				at: resolveSourceOffset,
				where: resolveSourceLocation,
				inspect: checkInput,
				findings,
			});
		else if (file.kind === "css")
			checkDeliveredCss(file.text, {
				at: resolveSourceOffset,
				where: resolveSourceLocation,
				inspect: checkInput,
				findings,
			});
		else if (["json", "webmanifest"].includes(file.kind))
			checkDeliveredJson(file.text, {
				at: resolveSourceOffset,
				where: resolveSourceLocation,
				inspect: checkInput,
				findings,
				addressProperty: file.path.endsWith(`/${partDelivery.jsonIndex}`)
					? "file"
					: undefined,
			});
		else checkInput(file.text, resolveSourceOffset);
	}

	return {
		findings,
		counts: { "delivery files": pages.length + assets.length },
	};
};

const isShown = (node) =>
	![...readAncestors(node.type === "text" ? node.parent : node)].some(
		(ancestor) => HIDDEN_ELEMENTS.has(ancestor.name),
	);

const findOwningBlock = (node) => {
	for (const ancestor of readAncestors(node.parent))
		if (!INLINE_ELEMENTS.has(ancestor.name)) return ancestor;

	return null;
};

const checkPriceAttributes = (page, node, findings) => {
	if (!isShown(node)) return;
	for (const attribute of TEXT_ATTRIBUTES) {
		if (attribute in node.attributes && PRICE.test(node.attributes[attribute]))
			findings.push(
				`${page.path}:${node.line}: <${node.name}> ${attribute}="${formatDiagnosticText(node.attributes[attribute])}" holds a price`,
			);
	}
};

const readPriceBlocks = (page, findings) => {
	const blocks = new Map();

	for (const node of listMarkupNodes(page.tree)) {
		if (node.type === "element") {
			checkPriceAttributes(page, node, findings);
			continue;
		}
		if (isCode(node) || node.parent.name === "style" || !isShown(node))
			continue;
		const owner = [...readAncestors(node.parent)].find((ancestor) =>
			MARKS.some((mark) => mark in ancestor.attributes),
		);
		if (owner && "data-field" in owner.attributes) continue;
		const block = findOwningBlock(node);
		const group = blocks.get(block) ?? { line: node.line, text: "" };
		group.text += node.text;
		blocks.set(block, group);
	}

	return blocks;
};

const checkPrice = (page, findings) => {
	const blocks = readPriceBlocks(page, findings);
	let scanned = 0;

	for (const { line, text } of blocks.values()) {
		const collapsed = resolveCollapsedText(text);
		if (collapsed === "") continue;
		scanned++;
		if (PRICE.test(collapsed))
			findings.push(
				`${page.path}:${line}: the text "${formatDiagnosticText(collapsed)}" holds a price`,
			);
	}

	return scanned;
};

export const checkStaticLaws = (
	{ pages, assets = [] },
	{ referenceMarkupProducts = [], targets: targetSettings },
) => {
	const findings = [];
	let scannedTexts = 0;

	for (const page of pages) {
		checkMarkup(page, page.tree, findings);
		checkSoupReference(page, findings, referenceMarkupProducts);
		scannedTexts += checkPrice(page, findings);
	}
	for (const file of assets) {
		if (file.kind === "css") checkStylesheet(file, findings);
		else if (file.kind === "js")
			checkScriptText(file.path, file.text, { firstLine: 1, findings });
		else if (file.kind === "svg")
			checkMarkup(file, parseHtml(file.text), findings);
	}

	const targets = checkTargets(pages, assets, {
		findings,
		settings: targetSettings,
	});

	return {
		findings,
		counts: {
			"scanned files": pages.length + assets.length,
			"scanned texts": scannedTexts,
			targets: targets,
		},
	};
};
