// A reference is a prepared site folder or a Git tree holding the same build layout.
import { readPageSettings } from "../../scripts/build/places.mjs";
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
import {
	readApps,
	requireGitTree,
	resolveScratchParent,
} from "../../scripts/build/places.mjs";
import { openSourceFiles } from "../../scripts/repository/source-files.mjs";
const require = createRequire(import.meta.url);

const ARCHIVE_LIMIT = 512 * 1024 * 1024;
const REFERENCE_FILES =
	/^(?:dist\/|src\/apps\/[^/]+\/dist\/|src\/(?:apps\/)?[^/]+\/(?:build|pages)\.json$)/;

// Only a supplied historical reference may have its own per-product output root.
export function referenceBuildRoot(root, site) {
	const historical = join(root, "src/apps", site, "dist");
	return existsSync(join(historical, site)) ? historical : join(root, "dist");
}

export function productPages(root, site, historical = false) {
	const dist = historical ? referenceBuildRoot(root, site) : join(root, "dist");
	return builtFiles(join(dist, site))
		.filter((path) => path.endsWith(".html"))
		.map((path) => join(site, path));
}

// Shared resources belong to a product's comparison only when it consumes them.
export function productFiles(root, site, historical = false) {
	const dist = historical ? referenceBuildRoot(root, site) : join(root, "dist");
	if (dist !== join(root, "dist")) return { dist, files: builtFiles(dist) };
	const pages = productPages(root, site);
	const own = builtFiles(join(dist, site)).map((path) => join(site, path));
	const current = join(root, "src", site, "pages/config.mjs");
	const config = historical
		? (referenceSourceFile(root, site, "pages/config.mjs") ??
			referenceSourceFile(root, site, "build.json"))
		: existsSync(current)
			? current
			: undefined;
	const manifest = config
		? config.endsWith(".mjs")
			? readPageSettings(config, root)
			: JSON.parse(readFileSync(config, "utf8"))
		: {};
	const {
		pageResourceGraph,
	} = require("../../scripts/test/page-resources.mjs");
	const graph = pageResourceGraph(dist, manifest);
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
	return { dist, files: [...new Set([...own, ...shared, ...extras])].sort() };
}

// A reference may contain the actual paths of an older source layout; current sources never use this fallback.
export function referenceSourceFile(root, site, name) {
	const current = join(root, "src", site, name);
	const historical = join(root, "src/apps", site, name);
	return [current, historical].find((path) =>
		statSync(path, { throwIfNoEntry: false })?.isFile(),
	);
}

export function sitesIn(root, historical = false) {
	const apps = join(root, "src");
	const sources = openSourceFiles(root);
	if (!sources.hasDirectory(apps) && !existsSync(join(root, "dist")))
		throw new Error(`No site build layout in ${root}`);
	const olderSites = historical
		? sources
				.entries("src/apps")
				.map((entry) => entry.name)
				.filter((site) =>
					existsSync(join(referenceBuildRoot(root, site), site)),
				)
		: [];
	return [...new Set([...readApps(root), ...olderSites])]
		.filter(
			(site) =>
				sources.exists(join(apps, site, "pages.json")) ||
				existsSync(
					join(
						historical ? referenceBuildRoot(root, site) : join(root, "dist"),
						site,
					),
				),
		)
		.sort();
}

export function builtFiles(directory, folder = "") {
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
}

export function requireBuiltHtml(directory, files = builtFiles(directory)) {
	if (!files.some((path) => path.endsWith(".html")))
		throw new Error(`No built HTML in ${directory}. Supply a prepared build.`);
}

export function openBuildReference(reference, root) {
	if (existsSync(reference)) return { root: resolve(reference), close() {} };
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
		reference + "^{tree}",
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
				return match ? [match[0].replace(/\/$/, "")] : [];
			}),
		),
	];
	if (
		!files.some((file) =>
			/^(?:dist|src\/apps\/[^/]+\/dist)\/.+\.html$/.test(file),
		)
	) {
		throw new Error(
			`Reference revision ${reference} has no built HTML. Supply a prepared build folder.`,
		);
	}
	const archive = git(["archive", "--format=tar", tree, "--", ...paths]);
	const temporary = mkdtempSync(
		join(resolveScratchParent(root), "build-reference-"),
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
}
