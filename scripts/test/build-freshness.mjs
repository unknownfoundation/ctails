// Compare each product's shipped files with the sources that can change its build.
import { readPageSettings } from "../build/places.mjs";
import { readdirSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { join, relative, resolve } from "node:path";
import { resolveParts } from "../build/parts.mjs";
import { openSourceFiles } from "../repository/source-files.mjs";

const BUILT_DIRECTORY = "dist";
const CROSS_PRODUCT_INPUTS = Object.freeze([
	"src/shared",
	"scripts/build",
	"scripts/lib/balloon-catalogue.mjs",
	"scripts/lib/first-load.mjs",
	"scripts/check/html.mjs",
	"package.json",
	"scripts/check/weight/budgets.json",
	"LICENSE",
	"LICENSE-CONTENT",
]);
const require = createRequire(import.meta.url);

function* fileTimes(path) {
	const entry = statSync(path, { throwIfNoEntry: false });
	if (entry?.isFile()) yield entry.mtimeMs;
	if (!entry?.isDirectory()) return;
	for (const child of readdirSync(path, { withFileTypes: true })) {
		if (
			child.name !== BUILT_DIRECTORY &&
			!child.name.startsWith(".") &&
			!child.isSymbolicLink()
		) {
			yield* fileTimes(join(path, child.name));
		} else if (child.isSymbolicLink()) {
			const target = statSync(join(path, child.name), {
				throwIfNoEntry: false,
			});
			if (target?.isFile()) yield target.mtimeMs;
		}
	}
}

function* declaredOutputs(
	root,
	product,
	{ scripts, styles, parts, dist, screenStyles },
) {
	if (scripts) yield scripts.out;
	if (styles) yield styles.out;
	for (const path of Object.keys(screenStyles ?? {})) yield join(product, path);
	yield* dist?.files ?? [];
	if (parts) {
		yield join(parts.out, "parts.js");
		yield join(parts.out, "parts.json");
		for (const part of resolveParts(root, product, parts).files)
			yield join(parts.out, part.name + ".js");
	}
}

function buildResources(dist, manifest, pages) {
	// The manifest declares the product's resource outputs. Page-only fixtures have no such outputs.
	if (
		!manifest.styles &&
		!manifest.scripts &&
		!manifest.parts &&
		!manifest.dist
	)
		return { files: new Set() };
	const { pageResourceGraph } = require("./page-resources.mjs");
	const resourcesOf = pageResourceGraph(dist, manifest);
	const files = new Set();
	for (const page of pages) {
		const graph = resourcesOf(join(dist, page));
		const [missing] = graph.missing;
		if (missing)
			return {
				problem: `missing build resource ${relative(dist, missing)} (from ${page})`,
			};
		for (const file of graph.sizes.keys()) files.add(file);
	}
	return { files };
}

export function findBuildProblem(root, product) {
	const sources = openSourceFiles(root);
	const app = join(root, "src", product);
	const dist = resolve(root, BUILT_DIRECTORY);
	if (
		!statSync(join(dist, product, "index.html"), {
			throwIfNoEntry: false,
		})?.isFile()
	)
		return "missing build";
	const { pages } = JSON.parse(sources.read(join(app, "pages.json"), "utf8"));
	const manifest = readPageSettings(join(app, "pages/config.mjs"), root);
	const builtPages = new Set([
		join(product, "index.html"),
		...Object.keys(pages),
	]);
	for (const file of [
		...builtPages,
		...declaredOutputs(root, product, manifest),
	]) {
		if (!statSync(join(dist, file), { throwIfNoEntry: false })?.isFile())
			return "missing build";
	}
	const { problem, files } = buildResources(dist, manifest, builtPages);
	if (problem) return problem;
	let newestSource = 0;
	function* readSourceTimes(folder) {
		for (const entry of sources.entries(folder)) {
			if (entry.name === BUILT_DIRECTORY || entry.name.startsWith("."))
				continue;
			const logical = join(folder, entry.name);
			if (entry.isDirectory()) yield* readSourceTimes(logical);
			else if (entry.isSymbolicLink()) {
				const target = statSync(sources.resolvePhysicalFile(logical), {
					throwIfNoEntry: false,
				});
				if (target?.isFile()) yield target.mtimeMs;
			} else yield* fileTimes(sources.resolvePhysicalFile(logical));
		}
	}
	for (const folder of [
		app,
		join(root, "data", product),
		join(root, "src/shared"),
	]) {
		for (const time of readSourceTimes(folder))
			newestSource = Math.max(newestSource, time);
	}
	for (const source of CROSS_PRODUCT_INPUTS.filter(
		(path) => !["src/shared"].includes(path),
	).map((path) => join(root, path))) {
		for (const time of fileTimes(source))
			newestSource = Math.max(newestSource, time);
	}
	for (const time of fileTimes(join(dist, product))) {
		if (time < newestSource) return "stale build";
	}
	for (const file of [
		...files,
		...[...declaredOutputs(root, product, manifest)].map((path) =>
			join(dist, path),
		),
	]) {
		if (statSync(file).mtimeMs < newestSource) return "stale build";
	}
	return null;
}
