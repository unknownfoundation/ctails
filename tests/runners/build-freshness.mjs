// Compare each product's shipped files with the sources that can change its build.
import {
	readSourceRecord,
	resolveSourceRecordPath,
} from "../../src/shared/build/source-record.mjs";
import { REPOSITORY_LAYOUT } from "../../scripts/shared/config/repository-layout.mjs";
import { PART_DELIVERY } from "../../scripts/shared/config/part-delivery.mjs";
import { findScriptAddress } from "../../scripts/shared/delivery/script-addresses.mjs";
import { readPageSettings } from "../../src/shared/build/places.mjs";
import { readdirSync, statSync } from "node:fs";
import { createRequire } from "node:module";
import { join, relative, resolve } from "node:path";
import { resolveParts } from "../../src/shared/build/resolve-parts.mjs";
import { buildSourceFileReader } from "../../src/shared/build/source-files.mjs";

const BUILT_DIRECTORY = "dist";
const CROSS_PRODUCT_INPUTS = Object.freeze([
	"src/shared",
	"scripts/build",
	"src/shared/build/source-files.mjs",
	"scripts/shared/records/check-balloon-catalogue.mjs",
	"src/shared/build/is-record.mjs",
	"src/shared/build/read-value-kind.mjs",
	"scripts/shared/delivery/first-load-weight.mjs",
	"scripts/shared/delivery/script-addresses.mjs",
	"scripts/shared/config/bundles.mjs",
	"src/shared/build/html.mjs",
	"package.json",
	"scripts/shared/config/weight-budgets.mjs",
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
	if (scripts) {
		yield scripts.out;
		if (scripts.deferred) yield scripts.deferred.out;
	}
	if (styles) yield styles.out;
	for (const path of Object.keys(screenStyles ?? {})) yield join(product, path);
	yield* dist?.files ?? [];
	if (parts) {
		yield join(parts.out, PART_DELIVERY.scriptIndex);
		yield join(parts.out, PART_DELIVERY.jsonIndex);
		for (const part of resolveParts(
			root,
			parts,
			REPOSITORY_LAYOUT.distributionFolder,
		).files)
			yield join(parts.out, part.name + ".js");
	}
}

const buildResources = (dist, manifest, pages, options) => {
	// The manifest declares the product's resource outputs. Page-only fixtures have no such outputs.
	if (
		!manifest.styles &&
		!manifest.scripts &&
		!manifest.parts &&
		!manifest.dist
	)
		return { files: new Set() };
	const {
		buildPageResourceGraph,
	} = require("../../scripts/shared/delivery/build-page-resource-graph.mjs");
	const resourcesOf = buildPageResourceGraph(dist, manifest, options);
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
};

export const findBuildProblem = (root, product, options) => {
	const sources = buildSourceFileReader(root);
	const app = join(root, "src", product);
	const dist = resolve(root, BUILT_DIRECTORY);
	if (
		!statSync(join(dist, product, "index.html"), {
			throwIfNoEntry: false,
		})?.isFile()
	)
		return "missing build";
	const { pages } = readSourceRecord(
		sources.read(
			resolveSourceRecordPath(
				join(app, REPOSITORY_LAYOUT.pageRegistry),
				sources.exists,
			),
			"utf8",
		),
	);
	const manifest = readPageSettings(
		join(app, "pages/config.mjs"),
		root,
		REPOSITORY_LAYOUT.distributionFolder,
	);
	const builtPages = new Set([
		join(product, "index.html"),
		...Object.keys(pages),
	]);
	const outputs = [...declaredOutputs(root, product, manifest)].map((path) => {
		const file = join(dist, path);

		return path.endsWith(".js") ? findScriptAddress(file) : file;
	});
	for (const file of [
		...[...builtPages].map((path) => join(dist, path)),
		...outputs,
	]) {
		if (!statSync(file, { throwIfNoEntry: false })?.isFile())
			return "missing build";
	}
	const { problem, files } = buildResources(
		dist,
		manifest,
		builtPages,
		options,
	);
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
	for (const file of [...files, ...outputs]) {
		if (statSync(file).mtimeMs < newestSource) return "stale build";
	}
	return null;
};
