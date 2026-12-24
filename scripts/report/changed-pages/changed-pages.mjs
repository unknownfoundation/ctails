// List built pages whose HTML bytes or local page resources changed.
// Usage: <site|all> --against=<folder|revision> [--root=<folder>] [--list=<file>]
import { writeProblemLine } from "../../shared/repository/output-lines.mjs";
import { REPORT_FOLDERS } from "../../shared/config/report-folders.mjs";
import { REPOSITORY_LAYOUT } from "../../shared/config/repository-layout.mjs";
import { LEGACY_BUILD_FILE } from "./settings.mjs";
import { PAGE_RESOURCES } from "../../shared/delivery/page-resources.mjs";
import { FAMILY_ASSET_PATHS } from "../../shared/config/asset-paths.mjs";
import { readPageSettings } from "../../../src/shared/build/places.mjs";
import { readFileSync, statSync } from "node:fs";
import { isAbsolute, join, relative, resolve, sep } from "node:path";
import { parseArgs } from "node:util";
import {
	resolveReportPath,
	writeReport,
} from "../../shared/repository/report-run.mjs";
import { buildPageResourceGraph } from "../../shared/delivery/build-page-resource-graph.mjs";
import { ROOT } from "../../shared/testing/roots.mjs";
import { buildSourceFileReader } from "../../../src/shared/build/source-files.mjs";
import {
	openBuildReference,
	productPages,
	referenceBuildRoot,
	referenceSourceFile,
	requireBuiltHtml,
	sitesIn,
} from "../../shared/testing/build-reference.mjs";
import { calculateTextOrder } from "../../shared/repository/calculate-text-order.mjs";

const PRODUCT_IDENTIFIER = /^[a-z][a-z0-9-]*$/;

const readBuild = (root, product, { isKnown, options, historical = false }) => {
	if (!isKnown) return { pages: [] };

	const sourceFolder = join(root, REPOSITORY_LAYOUT.sourceFolder, product);
	const dist = historical
		? referenceBuildRoot(root, product)
		: join(root, REPOSITORY_LAYOUT.distributionFolder);
	const pages = productPages(root, product, historical);

	requireBuiltHtml(dist, pages);

	const config = historical
		? (referenceSourceFile(root, product, REPOSITORY_LAYOUT.pageSettings) ??
			referenceSourceFile(root, product, LEGACY_BUILD_FILE))
		: join(sourceFolder, REPOSITORY_LAYOUT.pageSettings);
	const sources = buildSourceFileReader(root);
	const resolvePageSettings = () => {
		if (config && sources.exists(config)) {
			if (config.endsWith(".mjs")) {
				return readPageSettings(
					config,
					root,
					REPOSITORY_LAYOUT.distributionFolder,
				);
			}
			return JSON.parse(sources.read(config, "utf8"));
		}
		return {};
	};
	const resourcesOf = buildPageResourceGraph(
		dist,
		resolvePageSettings(),
		options,
	);

	return describePageBuild(dist, pages, resourcesOf);
};

export const describePageBuild = (dist, pages, resourcesOf) => ({
	pages,
	resolveBuiltFile: (path) => join(dist, path),
	listPageResources: (page) => {
		const graph = resourcesOf(join(dist, page));
		const missingPaths = graph.missing
			.map((file) => relative(dist, file))
			.filter(
				(path) =>
					!isAbsolute(path) && path !== ".." && !path.startsWith(`..${sep}`),
			);
		const paths = new Set([
			...[...graph.sizes.keys()].map((file) => relative(dist, file)),
			...missingPaths,
		]);

		return { missing: missingPaths, paths };
	},
});

const checkBuilds = (before, after, { isFile, readBytes }) => {
	const changedFiles = new Map();
	const hasFileChanged = (path) => {
		if (!changedFiles.has(path)) {
			const beforeFile = before.resolveBuiltFile?.(path);
			const afterFile = after.resolveBuiltFile?.(path);
			const left = Boolean(beforeFile && isFile(beforeFile));
			const right = Boolean(afterFile && isFile(afterFile));
			changedFiles.set(
				path,
				left !== right ||
					(left && !readBytes(beforeFile).equals(readBytes(afterFile))),
			);
		}

		return changedFiles.get(path);
	};
	const oldPages = new Set(before.pages);
	const newPages = new Set(after.pages);
	let unreadable;
	const hasPageResourceChanged = (page) => {
		const left = before.listPageResources(page);
		const right = after.listPageResources(page);

		if (
			left.paths.size !== right.paths.size ||
			[...right.paths].some(
				(path) => !left.paths.has(path) || hasFileChanged(path),
			)
		)
			return true;

		// Absence on one side is a change. The same absent dependency on both
		// sides cannot establish a successful empty comparison.
		const missing = right.missing.find((path) => left.missing.includes(path));

		if (missing && !unreadable) unreadable = { page, missing };

		return false;
	};

	return {
		changed: after.pages.filter(
			(page) =>
				!oldPages.has(page) ||
				hasFileChanged(page) ||
				hasPageResourceChanged(page),
		),
		gone: before.pages.filter((page) => !newPages.has(page)),
		compared: after.pages.length,
		unreadable,
	};
};

const physicalComparison = {
	openReference: openBuildReference,
	readSites: sitesIn,
	listPages: productPages,
	readBuild,
	readReportPath: resolveReportPath,
	writeList: writeReport,
	writeChanges: (output) => process.stdout.write(output),
	writeProblem: writeProblemLine,
	files: {
		isFile: (path) => statSync(path, { throwIfNoEntry: false })?.isFile(),
		readBytes: readFileSync,
	},
};

const comparePages = (
	args,
	{
		openReference,
		readSites,
		listPages,
		readBuild: readDistribution,
		readReportPath,
		writeList,
		writeChanges,
		writeProblem,
		files,
	},
) => {
	const pageResourceInputs = {
		resources: PAGE_RESOURCES,
		assets: FAMILY_ASSET_PATHS,
	};
	const {
		positionals: [which, extra],
		values,
	} = parseArgs({
		args,
		allowPositionals: true,
		options: {
			against: { type: "string" },
			root: { type: "string", default: ROOT },
			list: { type: "string" },
		},
	});

	if (!which || extra || !values.against || !PRODUCT_IDENTIFIER.test(which)) {
		// biome-ignore lint/security/noSecrets: Public diagnostic for an invalid comparison target.
		throw new Error("Give a site or all and --against=<folder|revision>");
	}

	const outputPath =
		values.list &&
		readReportPath(values.list, {
			site: ROOT,
			folder: REPORT_FOLDERS.addresses,
		});
	const current = resolve(values.root);
	const reference = openReference(values.against, current);

	try {
		const oldProducts = new Set(readSites(reference.root, true));
		const newProducts = new Set(readSites(current));
		// A source-only archive cannot witness the reference build.
		if (
			![...oldProducts].some(
				(product) => listPages(reference.root, product, true).length,
			)
		) {
			throw new Error(
				`Reference ${values.against} has no built HTML. Supply a prepared build folder.`,
			);
		}
		const products =
			which === "all"
				? [...new Set([...oldProducts, ...newProducts])].sort(
						calculateTextOrder,
					)
				: [which];
		const rows = products.map((product) => {
			if (!(oldProducts.has(product) || newProducts.has(product)))
				throw new Error(`Unknown site: ${product}`);

			return {
				...checkBuilds(
					readDistribution(reference.root, product, {
						isKnown: oldProducts.has(product),
						options: pageResourceInputs,
						historical: true,
					}),
					readDistribution(current, product, {
						isKnown: newProducts.has(product),
						options: pageResourceInputs,
					}),
					files,
				),
			};
		});
		const list = [...new Set(rows.flatMap((row) => row.changed))].sort(
			calculateTextOrder,
		);
		const unreadable = rows.find((row) => row.unreadable)?.unreadable;
		if (!list.length && unreadable)
			throw new Error(
				`unreadable local resource ${unreadable.missing} (from ${unreadable.page})`,
			);
		const output = list.length ? `${list.join("\n")}\n` : "";
		if (outputPath)
			writeList(outputPath, output, {
				site: ROOT,
				folder: REPORT_FOLDERS.addresses,
			});
		else writeChanges(output);
		for (const { gone } of rows)
			for (const page of gone.sort(calculateTextOrder))
				writeProblem(`gone: ${page}`);
		const countFieldEntries = (field) =>
			rows.reduce((total, row) => total + row[field].length, 0);
		const compared = rows.reduce((total, row) => total + row.compared, 0);
		writeProblem(
			"changed-pages: " +
				compared +
				" pages compared, " +
				countFieldEntries("changed") +
				" changed, " +
				countFieldEntries("gone") +
				" gone",
		);
	} finally {
		reference.close();
	}
};

export const runChangedPages = (args, effects = physicalComparison) => {
	try {
		comparePages(args, effects);
		return 0;
	} catch (error) {
		effects.writeProblem(`changed-pages: ${error.message}`);
		return 2;
	}
};

if (import.meta.main) process.exitCode = runChangedPages(process.argv.slice(2));
