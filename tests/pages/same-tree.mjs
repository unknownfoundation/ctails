// Compare generated HTML in document order, including nesting, element names, attributes and exact text nodes.
// Attribute order and markup that the repository's HTML reader discards (comments, doctype) do not count.
//   node tests/pages/same-tree.mjs <left.html> <right.html>
//   node tests/pages/same-tree.mjs [site|all] --against=<revision|folder> --list=<output-file> [--root=<folder>]
// List mode replaces the output file and exits 0 even for a nonempty list. The two-file check exits 1 for differences.
// Input errors exit 2.
import { readFileSync } from "node:fs";
import { join, resolve } from "node:path";
import { parse, walk } from "../../scripts/check/html.mjs";
import {
	resolveReportPath,
	writeReport,
} from "../../scripts/test/report-run.mjs";
import { ROOT, flag } from "../lib/roots.mjs";
import {
	openBuildReference,
	productPages,
	referenceBuildRoot,
	sitesIn,
} from "../lib/build-reference.mjs";

function rows(html) {
	const root = parse(html);
	const indices = new Map();
	return Array.from(walk(root), (node, index) => {
		indices.set(node, index);
		const parent = indices.get(node.parent) ?? null;
		return JSON.stringify(
			node.type === "text"
				? [parent, "#text", node.text]
				: [
						parent,
						node.name,
						Object.entries(node.attributes).sort(([a], [b]) =>
							a < b ? -1 : a > b ? 1 : 0,
						),
					],
		);
	}).slice(1);
}

function compareFiles(files) {
	if (files.length !== 2) throw new Error("expected two HTML files");
	const [left, right] = files.map((path) => rows(readFileSync(path, "utf8")));
	let differences = 0;
	for (let i = 0; i < Math.max(left.length, right.length); i++) {
		if (left[i] === right[i]) continue;
		differences++;
		console.log(
			`node ${i + 1}\n  left  ${left[i] ?? "(missing)"}\n  right ${right[i] ?? "(missing)"}`,
		);
	}
	console.log(
		`same-tree: ${left.length} nodes before, ${right.length} after, ${differences} differences`,
	);
	process.exitCode = differences ? 1 : 0;
}

function builtPages(root, site, historical = false) {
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
}

function writeList(args) {
	const against = flag(args, "against", ""),
		output = flag(args, "list", "");
	const positional = args.filter((arg) => !arg.startsWith("--"));
	if (
		!against ||
		!output ||
		positional.length > 1 ||
		args.some(
			(arg) => arg.startsWith("--") && !/^--(list|against|root)=/.test(arg),
		)
	) {
		throw new Error(
			"expected [site|all] --against=<revision|folder> --list=<output-file> [--root=<folder>]",
		);
	}
	const site = positional[0] ?? "all";
	if (!/^[a-z][a-z0-9-]*$/.test(site)) throw new Error(`Unknown site ${site}`);
	const target = resolveReportPath(output, { site: ROOT, kind: "addresses" });
	const root = resolve(flag(args, "root", ROOT));
	const reference = openBuildReference(against, root);
	try {
		compareTrees(
			builtPages(reference.root, site, true),
			builtPages(root, site),
			target,
		);
	} finally {
		reference.close();
	}
}

function compareTrees(before, after, output) {
	const paths = [...new Set([...before.keys(), ...after.keys()])].sort();
	const listed = new Set();
	let changed = 0,
		added = 0,
		gone = 0;
	for (const path of paths) {
		if (!before.has(path)) added++;
		else if (!after.has(path)) gone++;
		else {
			const left = readFileSync(before.get(path)),
				right = readFileSync(after.get(path));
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
		.sort()
		.map((page) => page + "\n")
		.join("");
	writeReport(output, list, { site: ROOT, kind: "addresses" });
	console.log(
		`same-tree: ${paths.length} pages checked, ${changed} changed, ${added} new, ${gone} gone, ${listed.size} listed`,
	);
}

try {
	const args = process.argv.slice(2);
	if (args.some((arg) => arg.startsWith("--"))) writeList(args);
	else compareFiles(args);
} catch (error) {
	console.error("same-tree: " + error.message);
	process.exitCode = 2;
}
