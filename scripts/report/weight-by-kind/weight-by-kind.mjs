// Attribute first-load bytes by kind without counting a shared resource twice.
// Usage: <built.html> [--dist=<site dist folder>]
import {
	writeOutputLine,
	writeProblemLine,
} from "../../shared/repository/output-lines.mjs";
import { basename, dirname, extname, relative, resolve } from "node:path";
import { readFileSync } from "node:fs";
import { calculateFirstLoadWeight } from "../../shared/delivery/first-load-weight.mjs";

const DIST_OPTION = /^--dist=.+/;
const JAVASCRIPT_EXTENSION = /\.m?js$/i;

const MARKUP = {
	"cards (approximate)": /<div class="card"[\s\S]*?<\/div><\/div><\/li>/g,
	"data-field": /\sdata-field=(?:"[^"]*"|'[^']*')/g,
	"data-label": /\sdata-label=(?:"[^"]*"|'[^']*')/g,
	"data-label-fill": /\sdata-label-fill=(?:"[^"]*"|'[^']*')/g,
	"data-supplement": /\sdata-supplement=(?:"[^"]*"|'[^']*')/g,
	"data-closed": /\sdata-closed-(?:set|value)=(?:"[^"]*"|'[^']*')/g,
	svg: /<svg\b[\s\S]*?<\/svg>/gi,
	script: /<script\b[\s\S]*?<\/script>/gi,
	style: /<style\b[\s\S]*?<\/style>/gi,
	img: /<img\b[^>]*>/gi,
	"whitespace runs": /\s{2,}/g,
	"next list": /<ol class="next-list"[\s\S]*?<\/ol>/g,
	"row heads": /<div class="row-head"[\s\S]*?<\/button><\/div>/g,
	"card links": /<a class="card-out"[\s\S]*?<\/a>/g,
	"visually hidden spans":
		/<span[^>]*class="visually-hidden"[^>]*>[^<]*<\/span>/g,
};
const LANDMARK =
	/^<(?:body|header|main|footer|section|nav|dialog|script|h2|aside)\b|^<(?:div|ol|svg) class="(?:card|hero|sky|tiles|next-list|sprite)"/i;
const HTML_TOKEN =
	/<!--[\s\S]*?-->|<![^>]*>|<\/?([a-z][\w:-]*)\b(?:[^"'<>]|"[^"]*"|'[^']*')*>/gi;
const RAW_BODY_TAGS = new Set(["script", "style", "textarea", "title"]);
const PICTURE = /\.(?:avif|gif|ico|jpe?g|png|svg|webp)$/i;
const countTextBytes = (text) => Buffer.byteLength(text);

const measure = (text, pattern) => {
	let size = 0,
		count = 0;

	for (const [match] of text.matchAll(pattern)) {
		size += countTextBytes(match);
		count++;
	}

	return { size, count };
};

const writeHtmlWeights = (text, writeLine) => {
	const kinds = new Map();
	const count = (kind, raw) =>
		kinds.set(kind, (kinds.get(kind) ?? 0) + countTextBytes(raw));
	const tokens = new RegExp(HTML_TOKEN);
	let at = 0,
		from = 0,
		section = "(head)";

	for (let token = tokens.exec(text); token; token = tokens.exec(text)) {
		const [raw, tag] = token;
		count("text", text.slice(at, token.index));
		const resolveMarkupKind = () => {
			if (tag) {
				return `<${tag.toLowerCase()}>`;
			}
			if (raw.startsWith("<!--")) {
				return "comment";
			}
			return "declaration";
		};
		count(resolveMarkupKind(), raw);
		if (LANDMARK.test(raw)) {
			if (from < token.index)
				writeLine(
					`html section\t${countTextBytes(text.slice(from, token.index))}\t${section}`,
				);
			section = raw;
			from = token.index;
		}
		at = tokens.lastIndex;
		if (tag && RAW_BODY_TAGS.has(tag.toLowerCase()) && !raw.startsWith("</")) {
			const close = new RegExp(`</${tag}\\s*>`, "ig");
			close.lastIndex = at;
			const end = close.exec(text)?.index ?? text.length;
			count(`${tag.toLowerCase()} body`, text.slice(at, end));
			tokens.lastIndex = end;
			at = end;
		}
	}
	count("text", text.slice(at));
	writeLine(`html section\t${countTextBytes(text.slice(from))}\t${section}`);
	for (const [kind, size] of kinds) writeLine(`html kind\t${size}\t${kind}`);
	for (const [name, pattern] of Object.entries(MARKUP)) {
		const { count: markCount, size } = measure(text, pattern);
		// biome-ignore lint/suspicious/noUnnecessaryConditions: The markup scan counts matches inside its loop.
		if (markCount) writeLine(`markup\t${size}\t${markCount}\t${name}`);
	}
};

const findDistributionFolder = (file) => {
	for (
		let folder = dirname(file);
		folder !== dirname(folder);
		folder = dirname(folder)
	)
		if (basename(folder) === "dist") return folder;
	throw new Error("give --dist=<folder> for a build folder with another name");
};

const readResourceKind = (file, kind) => {
	if (kind === ".html") return "html";
	if (kind === ".css") return "stylesheet";
	if (JAVASCRIPT_EXTENSION.test(file)) return "script";
	if (PICTURE.test(file)) return "picture";

	return "other";
};

const readWeightInput = (args) => {
	const [path, option] = args;

	if (
		!path ||
		extname(path) !== ".html" ||
		args.length > 2 ||
		(option !== undefined && !DIST_OPTION.test(option))
	) {
		// biome-ignore lint/security/noSecrets: Public weight inventory command usage.
		throw new Error("expected <built.html> [--dist=<folder>]");
	}

	const page = resolve(path);
	const dist = option
		? resolve(option.slice("--dist=".length))
		: findDistributionFolder(page);

	return { page, dist };
};

const writeWeightInventory = (args, { readText, readFileSize, writeLine }) => {
	const { page, dist } = readWeightInput(args);

	const {
		sizes,
		missing,
		bytes: total,
	} = calculateFirstLoadWeight(page, {
		dist,
		includeLazyImages: false,
		readText,
		readFileSize,
	});

	if (missing.length)
		throw new Error(`missing local resource: ${missing.join(", ")}`);

	const totals = new Map();

	for (const [file, size] of sizes) {
		const kind = extname(file);
		const group = readResourceKind(file, kind);
		totals.set(group, (totals.get(group) ?? 0) + size);
		writeLine(`${group}\t${size}\t${relative(dist, file)}`);
		if (kind === ".html") writeHtmlWeights(readText(file), writeLine);
	}
	for (const [group, size] of totals) writeLine(`total\t${size}\t${group}`);
	writeLine(
		`weight-by-kind: 1 page, ${sizes.size} files including the page, ${total} first-load bytes`,
	);
};

export const runWeightInventory = (
	args,
	{
		readText = (file) => readFileSync(file, "utf8"),
		readFileSize,
		writeLine = writeOutputLine,
		writeProblem = writeProblemLine,
	} = {},
) => {
	try {
		writeWeightInventory(args, { readText, readFileSize, writeLine });
		return 0;
	} catch (error) {
		writeProblem(`weight-by-kind: ${error.message}`);
		return 2;
	}
};

if (import.meta.main)
	process.exitCode = runWeightInventory(process.argv.slice(2));
