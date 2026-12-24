// A reference is a prepared site folder or a Git tree holding the same build layout.
import { resolveSourceRecordPath } from "../../../src/shared/build/source-record.mjs";
import { REPOSITORY_LAYOUT } from "../config/repository-layout.mjs";
import { PRODUCT_DISCOVERY } from "../config/product-discovery.mjs";
import { REPOSITORY_SCRATCH } from "../config/repository-scratch.mjs";
import { readPageSettings } from "../../../src/shared/build/places.mjs";
import { execFileSync } from "node:child_process";
import {
	existsSync,
	mkdtempSync,
	readFileSync,
	readdirSync,
	rmSync,
	statSync,
	writeFileSync,
} from "node:fs";
import { join, relative, resolve } from "node:path";
import { createRequire } from "node:module";
import { listDiscoveredProducts } from "../repository/product-discovery.mjs";
import { calculateTextOrder } from "../repository/calculate-text-order.mjs";
import { requireGitTree } from "../../../src/shared/build/source-files.mjs";
import { resolveScratchParent } from "../repository/repository-scratch.mjs";
import { buildSourceFileReader } from "../../../src/shared/build/source-files.mjs";
const require = createRequire(import.meta.url);

const ARCHIVE_LIMIT = 512 * 1024 * 1024;
const REFERENCE_FILES =
	/^(?:dist\/|src\/apps\/[^/]+\/dist\/|src\/(?:apps\/)?[^/]+\/(?:build\.json|page-registry\.(?:json|mjs)|pages\.(?:json|mjs)|parameters\.mjs|(?:pages|build\/registries)\/[a-z][a-z-]*-registry\.mjs|build\/config\.mjs)$)/;
const BUILT_HTML = /^(?:dist|src\/apps\/[^/]+\/dist)\/.+\.html$/;
const TRAILING_SLASH = /\/$/;

// Only a supplied historical reference may have its own per-product output root.
export const referenceBuildRoot = (root, site, hasPath = existsSync) => {
	const historical = join(root, "src/apps", site, "dist");
	return hasPath(join(historical, site)) ? historical : join(root, "dist");
};

export const productPages = (root, site, historical = false) => {
	const dist = historical ? referenceBuildRoot(root, site) : join(root, "dist");
	return builtFiles(join(dist, site))
		.filter((path) => path.endsWith(".html"))
		.map((path) => join(site, path));
};

// Shared resources belong to a product's comparison only when it consumes them.
export const productFiles = (
	root,
	site,
	{ historical = false, ...options },
) => {
	const dist = historical ? referenceBuildRoot(root, site) : join(root, "dist");
	if (dist !== join(root, "dist")) return { dist, files: builtFiles(dist) };
	const pages = productPages(root, site);
	const own = builtFiles(join(dist, site)).map((path) => join(site, path));
	const current = join(root, "src", site, "build/config.mjs");
	let config;
	if (historical) {
		config =
			referenceSourceFile(root, site, "build/config.mjs") ??
			referenceSourceFile(root, site, "pages/config.mjs") ??
			referenceSourceFile(root, site, "build.json");
	} else {
		if (existsSync(current)) {
			config = current;
		} else {
			config = undefined;
		}
	}
	let manifest;
	if (config) {
		if (config.endsWith(".mjs")) {
			manifest = readPageSettings(
				config,
				root,
				REPOSITORY_LAYOUT.distributionFolder,
			);
		} else {
			manifest = JSON.parse(readFileSync(config, "utf8"));
		}
	} else {
		manifest = {};
	}
	const {
		buildPageResourceGraph,
	} = require("../delivery/build-page-resource-graph.mjs");
	const graph = buildPageResourceGraph(dist, manifest, options);
	const shared = pages.flatMap((page) =>
		[...graph(join(dist, page)).sizes.keys()].map((file) =>
			relative(dist, file),
		),
	);
	const extras = [
		...(manifest.dist?.files ?? []),
		"shared/LICENSE",
		"shared/LICENSE-CONTENT",
		"shared/fonts/ofl.txt",
	].filter((file) => existsSync(join(dist, file)));
	return {
		dist,
		files: [...new Set([...own, ...shared, ...extras])].sort(
			calculateTextOrder,
		),
	};
};

// A reference may contain the actual paths of an older source layout; current sources never use this fallback.
export const referenceSourceFile = (root, site, name) => {
	const current = join(root, "src", site, name);
	const historical = join(root, "src/apps", site, name);
	const isFile = (path) => statSync(path, { throwIfNoEntry: false })?.isFile();
	return [
		current,
		historical,
		...(name === REPOSITORY_LAYOUT.pageRegistry
			? [
					join(root, "src", site, "pages.mjs"),
					join(root, "src/apps", site, "pages.mjs"),
				]
			: []),
	]
		.map((path) => resolveSourceRecordPath(path, isFile))
		.find(isFile);
};

export const sitesIn = (root, historical = false) => {
	const apps = join(root, "src");
	const sources = buildSourceFileReader(root);
	if (!(sources.hasDirectory(apps) || existsSync(join(root, "dist"))))
		throw new Error(`No site build layout in ${root}`);
	const olderSites = historical
		? sources
				.entries("src/apps")
				.map((entry) => entry.name)
				.filter((site) =>
					existsSync(join(referenceBuildRoot(root, site), site)),
				)
		: [];
	return [
		...new Set([
			...listDiscoveredProducts(root, PRODUCT_DISCOVERY),
			...olderSites,
		]),
	]
		.filter(
			(site) =>
				sources.exists(
					resolveSourceRecordPath(
						join(apps, site, REPOSITORY_LAYOUT.pageRegistry),
						sources.exists,
					),
				) ||
				existsSync(
					join(
						historical ? referenceBuildRoot(root, site) : join(root, "dist"),
						site,
					),
				),
		)
		.sort(calculateTextOrder);
};

export const builtFiles = (directory, folder = "") => {
	const current = join(directory, folder);
	if (!existsSync(current)) return [];
	return readdirSync(current, { withFileTypes: true })
		.sort((a, b) => a.name.localeCompare(b.name))
		.flatMap((entry) => {
			const name = join(folder, entry.name);
			if (entry.isDirectory()) return builtFiles(directory, name);
			if (entry.isFile()) return [name];
			throw new Error(
				`Expected a regular build file at ${join(directory, name)}`,
			);
		});
};

export const requireBuiltHtml = (directory, files = builtFiles(directory)) => {
	if (!files.some((path) => path.endsWith(".html")))
		throw new Error(`No built HTML in ${directory}. Supply a prepared build.`);
};

export const openBuildReference = (
	reference,
	root,
	{ hasPath = existsSync, openRevision = openBuildRevision } = {},
) => {
	if (hasPath(reference))
		return { root: resolve(reference), close: () => undefined };
	return openRevision(reference, root);
};

const openBuildRevision = (reference, root) => {
	requireGitTree(root);
	const git = (args) =>
		execFileSync("git", ["-C", root, ...args], {
			maxBuffer: ARCHIVE_LIMIT,
			stdio: ["ignore", "pipe", "pipe"],
		});
	const tree = git([
		"rev-parse",
		"--verify",
		"--end-of-options",
		`${reference}^{tree}`,
	])
		.toString()
		.trim();
	const files = git([
		"ls-tree",
		"-r",
		"-z",
		"--name-only",
		tree,
		"--",
		"src",
		"dist",
	])
		.toString()
		.split("\0");
	const paths = [
		...new Set(
			files.flatMap((file) => {
				const match = REFERENCE_FILES.exec(file);
				return match ? [match[0].replace(TRAILING_SLASH, "")] : [];
			}),
		),
	];
	if (!files.some((file) => BUILT_HTML.test(file))) {
		throw new Error(
			`Reference revision ${reference} has no built HTML. Supply a prepared build folder.`,
		);
	}
	const archive = git(["archive", "--format=tar", tree, "--", ...paths]);
	const temporary = mkdtempSync(
		join(resolveScratchParent(root, REPOSITORY_SCRATCH), "build-reference-"),
	);
	const close = () => rmSync(temporary, { recursive: true, force: true });
	try {
		const archiveFile = join(temporary, "reference.tar");
		writeFileSync(archiveFile, archive);
		execFileSync("tar", ["-xf", archiveFile, "-C", temporary], {
			stdio: ["ignore", "pipe", "pipe"],
		});
		rmSync(archiveFile);
		return { root: temporary, close };
	} catch (error) {
		close();
		throw error;
	}
};
