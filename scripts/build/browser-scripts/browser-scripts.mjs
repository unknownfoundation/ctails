// Bundles a product's browser modules into a classic script that also runs from a local file.
// Usage: <site>
import {
	writeOutputLine,
	writeProblemLine,
} from "../../shared/repository/output-lines.mjs";
import { REPOSITORY_LAYOUT } from "../../shared/config/repository-layout.mjs";
import { BUNDLE_SETTINGS } from "../../shared/config/bundles.mjs";
import { readSiteBuild } from "../../../src/shared/build/places.mjs";
import { ROOT } from "../../../src/shared/build/source-files.mjs";
import { writeFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { listBrowserModulePaths } from "../../shared/browser-bundles/list-browser-modules.mjs";
import { buildProductPageBundle } from "../../shared/browser-bundles/build-product-page-bundle.mjs";

const writeBrowserScript = (out, text) => {
	mkdirSync(dirname(out), { recursive: true });
	writeFileSync(out, text);
};

export const runBrowserBuild = (
	product,
	{
		root = ROOT,
		readManifest = readSiteBuild,
		readGraph = listBrowserModulePaths,
		bundlePage = buildProductPageBundle,
		environment = process.env,
		publish = writeBrowserScript,
	} = {},
) => {
	const manifest = readManifest(
		product,
		root,
		REPOSITORY_LAYOUT.distributionFolder,
	);
	const list = manifest?.scripts;
	if (!list)
		return {
			code: 2,
			line: "usage: node scripts/build/browser-scripts/browser-scripts.mjs <site> (a site with a browser entry)",
		};
	if (!list.entry) return { code: 1, line: "js: missing module entry" };
	try {
		const inputs = readGraph(root, list.entry);
		const { text } = bundlePage(root, product, {
			script: list,
			pageRegistry: manifest.pageRegistry,
			buildOptions: { environment, bundle: BUNDLE_SETTINGS },
		});
		publish(join(root, REPOSITORY_LAYOUT.distributionFolder, list.out), text);
		return {
			code: 0,
			line: `js ${product}: ${inputs.length} modules → dist/${list.out}, 0 faults`,
		};
	} catch (error) {
		return { code: 1, line: "js: " + error.message };
	}
};

if (import.meta.main) {
	const { code, line } = runBrowserBuild(process.argv[2]);
	(code === 0 ? writeOutputLine : writeProblemLine)(line);
	process.exit(code);
}
