// Compare generated HTML in document order, including nesting, element names, attributes and exact text nodes.
// Attribute order and markup that the repository's HTML reader discards (comments, doctype) do not count.
// Usage: <left.html> <right.html>
// Usage: [site|all] --against=<revision|folder> --list=<output-file> [--root=<folder>]
// List mode replaces the output file and exits 0 even for a nonempty list. The two-file check exits 1 for differences.
// Input errors exit 2.
import {
	writeOutputLine,
	writeProblemLine,
} from "../repository/output-lines.mjs";
import { calculateTextOrder } from "../repository/calculate-text-order.mjs";
import { REPORT_FOLDERS } from "../config/report-folders.mjs";
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { parseHtml, listMarkupNodes } from "../../../src/shared/build/html.mjs";
import { resolveReportPath, writeReport } from "../repository/report-run.mjs";
import { ROOT, flag } from "../testing/roots.mjs";
import {
	openBuildReference,
	productPages,
	referenceBuildRoot,
	sitesIn,
} from "../testing/build-reference.mjs";

const SITE_NAME = /^[a-z][a-z0-9-]*$/;
const LIST_OPTION = /^--(list|against|root)=/;

const rows = (html) => {
	const root = parseHtml(html);
	const indices = new Map();
	return Array.from(listMarkupNodes(root), (node, index) => {
		indices.set(node, index);
		const parent = indices.get(node.parent) ?? null;
		return JSON.stringify(
			node.type === "text"
				? [parent, "#text", node.text]
				: [
						parent,
						node.name,
						Object.entries(node.attributes).sort(([a], [b]) => {
							if (a < b) {
								return -1;
							}
							if (a > b) {
								return 1;
							}
							return 0;
						}),
					],
		);
	}).slice(1);
};

const compareFiles = (files) => {
	if (files.length !== 2) throw new Error("expected two HTML files");
	const [left, right] = files.map((path) => rows(readFileSync(path, "utf8")));
	let differences = 0;
	for (let i = 0; i < Math.max(left.length, right.length); i++) {
		if (left[i] === right[i]) continue;
		differences++;
		writeOutputLine(
			`node ${i + 1}\n  left  ${left[i] ?? "(missing)"}\n  right ${right[i] ?? "(missing)"}`,
		);
	}
	writeOutputLine(
		`same-tree: ${left.length} nodes before, ${right.length} after, ${differences} differences`,
	);
	process.exitCode = Number(differences > 0);
};

const builtPages = (root, site, historical = false) => {
	const pages = new Map();
	for (const app of site === "all" ? sitesIn(root, historical) : [site]) {
		const dist = historical
			? referenceBuildRoot(root, app)
			: join(root, "dist");
		for (const page of productPages(root, app, historical)) {
			pages.set(`${app}/${page}`, join(dist, page));
		}
	}
	if (!pages.size)
		throw new Error(
			`No built HTML in ${root} for ${site}. Supply a prepared build.`,
		);
	return pages;
};

const writeList = (args) => {
	const against = flag(args, "against", ""),
		output = flag(args, "list", "");
	const positional = args.filter((arg) => !arg.startsWith("--"));
	if (
		!(against && output) ||
		positional.length > 1 ||
		args.some((arg) => arg.startsWith("--") && !LIST_OPTION.test(arg))
	) {
		throw new Error(
			// biome-ignore lint/security/noSecrets: Public command usage.
			"expected [site|all] --against=<revision|folder> --list=<output-file> [--root=<folder>]",
		);
	}
	const site = positional[0] ?? "all";
	if (!SITE_NAME.test(site)) throw new Error(`Unknown site ${site}`);
	const target = resolveReportPath(output, {
		site: ROOT,
		folder: REPORT_FOLDERS.addresses,
	});
	const root = resolve(flag(args, "root", ROOT));
	const reference = openBuildReference(against, root);
	try {
		compareTrees(
			builtPages(reference.root, site, true),
			builtPages(root, site),
			{ output: target },
		);
	} finally {
		reference.close();
	}
};

export const compareTrees = (
	before,
	after,
	{
		output,
		readBytes = readFileSync,
		writeList: writePageList = writeReport,
		writeLine = writeOutputLine,
	},
) => {
	const paths = [...new Set([...before.keys(), ...after.keys()])].sort(
		calculateTextOrder,
	);
	const listed = new Set();
	let changed = 0,
		added = 0,
		gone = 0;
	for (const path of paths) {
		if (!before.has(path)) added++;
		else if (!after.has(path)) gone++;
		else {
			const left = readBytes(before.get(path)),
				right = readBytes(after.get(path));
			if (left.equals(right)) continue;
			const a = rows(left.toString()),
				b = rows(right.toString());
			if (a.length === b.length && a.every((row, index) => row === b[index]))
				continue;
			changed++;
		}
		listed.add(path.slice(path.indexOf("/") + 1));
	}
	const list = [...listed]
		.sort(calculateTextOrder)
		.map((page) => `${page}\n`)
		.join("");
	writePageList(output, list, {
		site: ROOT,
		folder: REPORT_FOLDERS.addresses,
	});
	writeLine(
		`same-tree: ${paths.length} pages checked, ${changed} changed, ${added} new, ${gone} gone, ${listed.size} listed`,
	);
};

if (import.meta.main) {
	try {
		const args = process.argv.slice(2);
		if (args.some((arg) => arg.startsWith("--"))) writeList(args);
		else compareFiles(args);
	} catch (error) {
		writeProblemLine(`same-tree: ${error.message}`);
		process.exitCode = 2;
	}
}
