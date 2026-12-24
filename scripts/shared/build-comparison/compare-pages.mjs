// Compare each delivered file in the candidate with its reference counterpart.
import {
	writeOutputLine,
	writeProblemLine,
} from "../repository/output-lines.mjs";
import { calculateTextOrder } from "../repository/calculate-text-order.mjs";
import { PAGE_RESOURCES } from "../delivery/page-resources.mjs";
import { FAMILY_ASSET_PATHS } from "../config/asset-paths.mjs";
import { readFileSync } from "node:fs";
import { extname, join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { ROOT } from "../testing/roots.mjs";
import {
	openBuildReference,
	productFiles,
	requireBuiltHtml,
	sitesIn,
} from "../testing/build-reference.mjs";

const SITE_NAME = /^[a-z][a-z0-9-]*$/;

const CONTEXT = 120; // characters shown on each side of the place two files part
const TEXT = new Set([".html", ".css", ".js", ".mjs", ".json", ".svg", ".txt"]);

const textComparison = ({ rename, drop }) => {
	const renamed = new Map(
		rename ? JSON.parse(readFileSync(rename, "utf8")) : [],
	);
	if (
		[...renamed].some(
			([from, to]) =>
				typeof from !== "string" || !from || typeof to !== "string",
		)
	) {
		throw new Error("A rename map needs pairs of text strings");
	}
	// A single replacement pass keeps a result from being matched by another pair.
	const longestFirst = [...renamed.keys()].sort((a, b) => b.length - a.length);
	const pattern = longestFirst.length
		? new RegExp(longestFirst.map(quotePattern).join("|"), "g")
		: null;
	return {
		drops: drop.map(
			(attribute) => new RegExp(`\\s${quotePattern(attribute)}="[^"]*"`, "g"),
		),
		renamed,
		pattern,
	};
};

const quotePattern = (text) => {
	return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
};

const plain = (text, ext, { drops, renamed, pattern }) => {
	let t = pattern ? text.replace(pattern, (match) => renamed.get(match)) : text;
	if (ext === ".html" || ext === ".svg") {
		t = t.replace(/<!--[\s\S]*?-->/g, "");
		for (const d of drops) t = t.replace(d, "");
		return t.replace(/>\s+</g, "><").replace(/\s+/g, " ").trim();
	}
	if (ext === ".css" || ext === ".js" || ext === ".mjs")
		t = t
			.replace(/\/\*[\s\S]*?\*\//g, "")
			.replace(/(^|[^:'"`\\])\/\/[^\n]*/g, "$1");
	return t
		.replace(/\s*([{};,:])\s*/g, "$1")
		.replace(/\s+/g, " ")
		.trim();
};
const at = (x, y) => {
	let i = 0;
	while (i < x.length && x[i] === y[i]) i++;
	return i;
};

const run = (args) => {
	const {
		positionals: [which, extra],
		values,
	} = parseArgs({
		allowPositionals: true,
		args,
		options: {
			against: { type: "string" },
			root: { type: "string", default: ROOT },
			strict: { type: "boolean" },
			text: { type: "boolean" },
			rename: { type: "string" },
			drop: { type: "string", multiple: true, default: [] },
		},
	});
	if (!which || extra || !values.against || !SITE_NAME.test(which)) {
		// biome-ignore lint/security/noSecrets: Public command usage.
		throw new Error("Give a site or all and --against=<folder|revision>");
	}
	const usesText = values.text || values.rename || values.drop.length;
	if (values.strict && usesText)
		throw new Error("Choose either strict byte comparison or text comparison");
	const text = textComparison(values);
	const root = resolve(values.root);
	const reference = openBuildReference(values.against, root);
	try {
		const sites =
			which === "all"
				? [
						...new Set([...sitesIn(reference.root, true), ...sitesIn(root)]),
					].sort(calculateTextOrder)
				: [which];
		if (!sites.length) throw new Error(`No sites to compare in ${root}`);
		const counts = { same: 0, sameText: 0, differ: 0, added: 0, gone: 0 };
		for (const site of sites) {
			writeOutputLine(`== ${site}: ${values.against} against ${root}`);
			compareSite({
				before: productFiles(reference.root, site, {
					resources: PAGE_RESOURCES,
					assets: FAMILY_ASSET_PATHS,
					historical: true,
				}),
				after: productFiles(root, site, {
					resources: PAGE_RESOURCES,
					assets: FAMILY_ASSET_PATHS,
				}),
				site,
				strict: !usesText,
				text,
				counts,
			});
		}
		const { same, sameText, differ, added, gone } = counts;
		writeOutputLine(
			`${same + sameText + differ} files compared: ${same} same, ${sameText} same as text, ${differ} differ; ${added} added, ${gone} gone`,
		);
		process.exitCode = Number(differ + added + gone > 0);
	} finally {
		reference.close();
	}
};

export const compareSite = (
	{ before, after, site, strict, text, counts },
	{ readBytes = readFileSync, writeLine = writeOutputLine } = {},
) => {
	const left = before.files,
		right = after.files;
	requireBuiltHtml(join(before.dist, site), left);
	requireBuiltHtml(join(after.dist, site), right);
	const oldFiles = new Set(left),
		newFiles = new Set(right);
	for (const file of left) {
		if (!newFiles.has(file)) {
			counts.gone++;
			writeLine(`GONE     ${file}`);
		}
	}
	for (const file of right) {
		if (!oldFiles.has(file)) {
			counts.added++;
			writeLine(`ADDED    ${file}`);
		}
	}
	for (const file of left.filter((path) => newFiles.has(path))) {
		const x = readBytes(join(before.dist, file)),
			y = readBytes(join(after.dist, file));
		if (x.equals(y)) {
			counts.same++;
			continue;
		}
		const ext = extname(file);
		if (strict || !TEXT.has(ext)) {
			counts.differ++;
			writeLine(
				`DIFFERS  ${file} at byte ${at(x, y)}: ${x.length} bytes and ${y.length}`,
			);
			continue;
		}
		const px = plain(String(x), ext, text),
			py = plain(String(y), ext, { ...text, pattern: null });
		if (px === py) {
			counts.sameText++;
			writeLine(`as text  ${file}`);
			continue;
		}
		counts.differ++;
		const i = at(px, py);
		writeLine(
			`DIFFERS  ${file} at ${i}:\n  A …${px.slice(Math.max(0, i - CONTEXT), i + CONTEXT)}…\n  B …${py.slice(Math.max(0, i - CONTEXT), i + CONTEXT)}…`,
		);
	}
};

if (import.meta.main) {
	try {
		run(process.argv.slice(2));
	} catch (error) {
		writeProblemLine("pages: " + error.message);
		process.exitCode = 2;
	}
}
