// List built pages whose HTML bytes or local page resources changed.
//   node scripts/test/changed-pages.mjs <site|all> --against=<folder|revision> [--root=<folder>] [--list=<file>]
import { readPageSettings } from "../build/places.mjs";
import { readFileSync, statSync } from "node:fs";
import { isAbsolute, join, relative, resolve, sep } from "node:path";
import { parseArgs } from "node:util";
import { resolveReportPath, writeReport } from "./report-run.mjs";
import { pageResourceGraph } from "./page-resources.mjs";
import { ROOT } from "../../tests/lib/roots.mjs";
import { openSourceFiles } from "../repository/source-files.mjs";
import {
	openBuildReference,
	productPages,
	referenceBuildRoot,
	referenceSourceFile,
	requireBuiltHtml,
	sitesIn,
} from "../../tests/lib/build-reference.mjs";

function readBuild(root, site, isKnown, historical = false) {
	if (!isKnown) return { pages: [], resourcesOf: () => [] };
	const app = join(root, "src", site);
	const dist = historical ? referenceBuildRoot(root, site) : join(root, "dist");
	const pages = productPages(root, site, historical);
	requireBuiltHtml(dist, pages);
	const config = historical
		? (referenceSourceFile(root, site, "pages/config.mjs") ??
			referenceSourceFile(root, site, "build.json"))
		: join(app, "pages/config.mjs");
	const sources = openSourceFiles(root);
	const resourcesOf = pageResourceGraph(
		dist,
		config && sources.exists(config)
			? config.endsWith(".mjs")
				? readPageSettings(config, root)
				: JSON.parse(sources.read(config, "utf8"))
			: {},
	);
	return {
		pages,
		file: (path) => join(dist, path),
		resourcesOf: (page) => {
			const graph = resourcesOf(join(dist, page));
			return new Set(
				[...graph.sizes.keys(), ...graph.missing]
					.map((file) => relative(dist, file))
					.filter(
						(path) =>
							!isAbsolute(path) &&
							path !== ".." &&
							!path.startsWith(".." + sep),
					),
			);
		},
	};
}

function compareBuilds(before, after) {
	const changedFiles = new Map();
	function differs(path) {
		if (!changedFiles.has(path)) {
			const a = before.file?.(path);
			const b = after.file?.(path);
			const left = Boolean(
				a && statSync(a, { throwIfNoEntry: false })?.isFile(),
			);
			const right = Boolean(
				b && statSync(b, { throwIfNoEntry: false })?.isFile(),
			);
			changedFiles.set(
				path,
				left !== right || (left && !readFileSync(a).equals(readFileSync(b))),
			);
		}
		return changedFiles.get(path);
	}
	const oldPages = new Set(before.pages);
	const newPages = new Set(after.pages);
	function resourcesDiffer(page) {
		const left = before.resourcesOf(page);
		const right = after.resourcesOf(page);
		return (
			left.size !== right.size ||
			[...right].some((path) => !left.has(path) || differs(path))
		);
	}
	return {
		changed: after.pages.filter(
			(page) => !oldPages.has(page) || differs(page) || resourcesDiffer(page),
		),
		gone: before.pages.filter((page) => !newPages.has(page)),
		compared: after.pages.length,
	};
}

function run() {
	const {
		positionals: [which, extra],
		values,
	} = parseArgs({
		allowPositionals: true,
		options: {
			against: { type: "string" },
			root: { type: "string", default: ROOT },
			list: { type: "string" },
		},
	});
	if (!which || extra || !values.against || !/^[a-z][a-z0-9-]*$/.test(which)) {
		throw new Error("Give a site or all and --against=<folder|revision>");
	}
	const outputPath =
		values.list &&
		resolveReportPath(values.list, { site: ROOT, kind: "addresses" });
	const current = resolve(values.root);
	const reference = openBuildReference(values.against, current);
	try {
		const oldSites = new Set(sitesIn(reference.root, true));
		const newSites = new Set(sitesIn(current));
		// Requiring a built reference distinguishes an unbuilt archive from a new site.
		if (
			![...oldSites].some(
				(site) => productPages(reference.root, site, true).length,
			)
		) {
			throw new Error(
				`Reference ${values.against} has no built HTML. Supply a prepared build folder.`,
			);
		}
		const sites =
			which === "all"
				? [...new Set([...oldSites, ...newSites])].sort()
				: [which];
		const rows = sites.map((site) => {
			if (!oldSites.has(site) && !newSites.has(site))
				throw new Error("Unknown site: " + site);
			return {
				site,
				...compareBuilds(
					readBuild(reference.root, site, oldSites.has(site), true),
					readBuild(current, site, newSites.has(site)),
				),
			};
		});
		const list = [...new Set(rows.flatMap((row) => row.changed))].sort();
		const output = list.length ? list.join("\n") + "\n" : "";
		if (outputPath)
			writeReport(outputPath, output, { site: ROOT, kind: "addresses" });
		else process.stdout.write(output);
		for (const { site, gone } of rows)
			for (const page of gone.sort())
				console.error("gone: " + site + "/" + page);
		const sum = (field) =>
			rows.reduce((total, row) => total + row[field].length, 0);
		const compared = rows.reduce((total, row) => total + row.compared, 0);
		console.error(
			"changed-pages: " +
				compared +
				" pages compared, " +
				sum("changed") +
				" changed, " +
				sum("gone") +
				" gone",
		);
	} finally {
		reference.close();
	}
}

try {
	run();
} catch (error) {
	console.error("changed-pages: " + error.message);
	process.exitCode = 2;
}
