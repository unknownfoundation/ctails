// Verify that the prepared build contains every declared output and reachable resource.
import {
	readSourceRecord,
	resolveSourceRecordPath,
} from "../../src/shared/build/source-record.mjs";
import { REPOSITORY_LAYOUT } from "../shared/config/repository-layout.mjs";
import { PART_DELIVERY } from "../shared/config/part-delivery.mjs";
import { findScriptAddress } from "../shared/delivery/script-addresses.mjs";
import { readPageSettings } from "../../src/shared/build/places.mjs";
import { statSync } from "node:fs";
import { createRequire } from "node:module";
import { join, relative, resolve } from "node:path";
import { resolveParts } from "../../src/shared/build/resolve-parts.mjs";
import { buildSourceFileReader } from "../../src/shared/build/source-files.mjs";

const BUILT_DIRECTORY = "dist";

const require = createRequire(import.meta.url);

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
			yield join(parts.out, `${part.name}.js`);
	}
}

const buildResources = ({ dist, manifest, pages, options }) => {
	// The manifest declares the product's resource outputs. Page-only fixtures have no such outputs.
	if (!(manifest.styles || manifest.scripts || manifest.parts || manifest.dist))
		return;
	const {
		buildPageResourceGraph,
	} = require("../shared/delivery/build-page-resource-graph.mjs");
	const resourcesOf = buildPageResourceGraph(dist, manifest, options);
	for (const page of pages) {
		const graph = resourcesOf(join(dist, page));
		const [missing] = graph.missing;
		if (missing)
			return `missing build resource ${relative(dist, missing)} (from ${page})`;
	}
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
		join(app, "build/config.mjs"),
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
	return buildResources({ dist, manifest, pages: builtPages, options }) ?? null;
};
