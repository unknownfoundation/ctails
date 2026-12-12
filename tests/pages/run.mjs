// The pages test: a site's built files, each the same as in another copy of the site (tests/lib/roots.mjs: a folder
// or a git tag by --against). It proves that a step which only moves or renames things left the output alone, before
// any frame is taken. Each file of dist/ is one of:
//   same          byte for byte;
//   same as text  equal once comments and the white space between tags and around a rule's punctuation are set
//                 aside (a page's <!-- -->, a stylesheet's or a script's /* */ and //), and once the pairs of
//                 --rename=<file> are applied to the other copy: [["from", "to"], …], for a key or a class renamed on
//                 purpose; --drop=<attribute> (once or more) sets an attribute aside in both, as data-label;
//   differs       with the first place it parts, in context;
//   added, gone   a file only one copy holds.
// Exit 0 when nothing differs, is added or gone. The default compares bytes and the text mode normalizes them.
//
//   node tests/pages/run.mjs <site|all> --against=<folder|revision> [--root=<folder>] [--strict | --text [--rename=<file>] [--drop=<attribute>]]
import { readFileSync } from "node:fs";
import { extname, join, resolve } from "node:path";
import { parseArgs } from "node:util";
import { ROOT } from "../lib/roots.mjs";
import {
	openBuildReference,
	productFiles,
	requireBuiltHtml,
	sitesIn,
} from "../lib/build-reference.mjs";

const CONTEXT = 120; // characters shown on each side of the place two files part
const TEXT = new Set([".html", ".css", ".js", ".mjs", ".json", ".svg", ".txt"]);

function textComparison({ rename, drop }) {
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
}

function quotePattern(text) {
	return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function plain(text, ext, { drops, renamed, pattern }) {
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
}
const at = (x, y) => {
	let i = 0;
	while (i < x.length && x[i] === y[i]) i++;
	return i;
};

function run(args) {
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
	if (!which || extra || !values.against || !/^[a-z][a-z0-9-]*$/.test(which)) {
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
					].sort()
				: [which];
		if (!sites.length) throw new Error(`No sites to compare in ${root}`);
		const counts = { same: 0, sameText: 0, differ: 0, added: 0, gone: 0 };
		for (const site of sites) {
			console.log(`== ${site}: ${values.against} against ${root}`);
			compareSite({
				before: productFiles(reference.root, site, true),
				after: productFiles(root, site),
				site,
				strict: !usesText,
				text,
				counts,
			});
		}
		const { same, sameText, differ, added, gone } = counts;
		console.log(
			`${same + sameText + differ} files compared: ${same} same, ${sameText} same as text, ${differ} differ; ${added} added, ${gone} gone`,
		);
		process.exitCode = differ || added || gone ? 1 : 0;
	} finally {
		reference.close();
	}
}

function compareSite({ before, after, site, strict, text, counts }) {
	const left = before.files,
		right = after.files;
	requireBuiltHtml(join(before.dist, site), left);
	requireBuiltHtml(join(after.dist, site), right);
	const oldFiles = new Set(left),
		newFiles = new Set(right);
	for (const file of left) {
		if (!newFiles.has(file)) {
			counts.gone++;
			console.log(`GONE     ${file}`);
		}
	}
	for (const file of right) {
		if (!oldFiles.has(file)) {
			counts.added++;
			console.log(`ADDED    ${file}`);
		}
	}
	for (const file of left.filter((path) => newFiles.has(path))) {
		const x = readFileSync(join(before.dist, file)),
			y = readFileSync(join(after.dist, file));
		if (x.equals(y)) {
			counts.same++;
			continue;
		}
		const ext = extname(file);
		if (strict || !TEXT.has(ext)) {
			counts.differ++;
			console.log(
				`DIFFERS  ${file} at byte ${at(x, y)}: ${x.length} bytes and ${y.length}`,
			);
			continue;
		}
		const px = plain(String(x), ext, text),
			py = plain(String(y), ext, { ...text, pattern: null });
		if (px === py) {
			counts.sameText++;
			console.log(`as text  ${file}`);
			continue;
		}
		counts.differ++;
		const i = at(px, py);
		console.log(
			`DIFFERS  ${file} at ${i}:\n  A …${px.slice(Math.max(0, i - CONTEXT), i + CONTEXT)}…\n  B …${py.slice(Math.max(0, i - CONTEXT), i + CONTEXT)}…`,
		);
	}
}

try {
	run(process.argv.slice(2));
} catch (error) {
	console.error("pages: " + error.message);
	process.exitCode = 2;
}
