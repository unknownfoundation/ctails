// Renders a product's pages and the sound scripts, deferred scripts and screen styles they request.
// Usage: <product> [product render options]
import { PAGE_ASSETS } from "./settings.mjs";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { DELIVERY_SUPPORT } from "../../shared/config/delivery-support.mjs";
import { BUNDLE_SETTINGS } from "../../shared/config/bundles.mjs";
import { REPOSITORY_LAYOUT } from "../../shared/config/repository-layout.mjs";
import { readSiteBuild } from "../../../src/shared/build/places.mjs";
import { ROOT } from "../../../src/shared/build/source-files.mjs";
import { writeBuildProblem } from "../../../src/shared/build/problems.mjs";

const readBuildStamp = (root, manifest, environment) => {
	const { version } = JSON.parse(readFileSync(join(root, manifest), "utf8"));

	if (typeof version !== "string" || !version)
		throw new Error(`${manifest} must name the site version`);

	return {
		buildVersion: version,
		buildDate: environment.SITE_BUILD_DATE,
		buildCommit: environment.SITE_BUILD_COMMIT,
	};
};

export const renderProductPages = async (
	[product, ...args],
	{
		bundle,
		readStamp,
		distributionFolder,
		environment,
		support,
		pageAssets,
		readSettings = readSiteBuild,
		buildResource = buildPageResource,
	},
) => {
	const settings = readSettings(product, undefined, distributionFolder);
	const pages = await settings.renderPages({
		settings,
		argumentsList: args,
		readStamp,
		pageAssets,
	});

	if (typeof pages !== "object") return pages;

	let step = pages.next();

	while (!step.done) {
		const built = await buildResource(step.value, {
			bundle,
			environment,
			support,
		});
		step = pages.next(built);
	}

	return step.value;
};

const buildPageResource = async (request, { bundle, environment, support }) => {
	switch (request.kind) {
		case "sound": {
			const { buildSoundScript, checkSoundCalls } = await import(
				"../../shared/browser-bundles/build-sound-script.mjs"
			);
			checkSoundCalls(request.scripts, request.settings, {
				writeWarning: writeBuildProblem,
				buildInputs: {
					root: request.root,
					bundle,
					support,
				},
			});

			return buildSoundScript(request.options, request.root, {
				bundle,
				support,
				environment,
			});
		}
		case "deferred": {
			const { buildBrowserBundle } = await import(
				"../../shared/browser-bundles/build-browser-bundle.mjs"
			);
			const { listBrowserModulePaths } = await import(
				"../../shared/browser-bundles/list-browser-modules.mjs"
			);
			listBrowserModulePaths(request.root, request.entry);

			return buildBrowserBundle(request.root, request.options, bundle).text;
		}
		case "screenStyles": {
			const { renderScreenStyles } = await import(
				"../../shared/delivery/build-stylesheet-bundle.mjs"
			);

			return renderScreenStyles(request.manifest, request.root, bundle);
		}
		default:
			throw new Error(`Unrecognized page build resource ${request.kind}`);
	}
};

if (import.meta.main)
	process.exitCode = await renderProductPages(process.argv.slice(2), {
		bundle: BUNDLE_SETTINGS,
		distributionFolder: REPOSITORY_LAYOUT.distributionFolder,
		readStamp: () =>
			readBuildStamp(ROOT, REPOSITORY_LAYOUT.packageManifest, process.env),
		environment: process.env,
		support: DELIVERY_SUPPORT,
		pageAssets: PAGE_ASSETS,
	});
