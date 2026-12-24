import { join } from "node:path";
import { isReviewAddressMode } from "../../../../src/shared/build/review-addresses.mjs";
import {
	buildFileHash,
	buildInventoryPath,
} from "../../delivery/read-distribution-inventory.mjs";
import { listBrowserModulePaths } from "../../browser-bundles/list-browser-modules.mjs";
import { BUILT_EVIDENCE } from "../../../check/built-evidence/settings.mjs";
import { renderBrowserSources } from "../../../check/source-links/render-browser-sources.mjs";
import { buildCheckValues } from "./check-values.mjs";
import { buildBrowserSourceInputs } from "./browser-source-inputs.mjs";
import records from "./browser-source-records.mjs";
import { buildSourceModuleReader } from "./source-module-values.mjs";
import { EXCEPTIONS, inspectSourceLinks } from "./source-link-values.mjs";

const NORMAL_BUNDLE = 'export const settings = { phase: "public" };';

const REVIEW_BUNDLE = 'export const settings = { phase: "review" };';

const DEFERRED_BUNDLE = 'export const panel = "table";';

const BUILT_FOLDER = /^dist\//;

export const buildBrowserEvidence = (site) =>
	buildBrowserSourceInputs(site, records);

export const buildSourceDeliveryCase = (
	site,
	{ assembled = false, includeDeferred = false } = {},
) => {
	const root = "/check-values";
	const source = `src/${site}/`;
	const folder = assembled ? "assembly" : "dist";
	const scripts = {
		entry: `${source}entry.mjs`,
		out: `${site}/page.js`,
		...(includeDeferred
			? {
					deferred: {
						entry: `${source}deferred.mjs`,
						out: `${site}/deferred.js`,
					},
				}
			: {}),
	};
	const { assets, pages } = buildBrowserEvidence(site);
	const files = Object.fromEntries(
		[...assets, ...pages].map(({ file, text }) => [
			file.replace(BUILT_FOLDER, `${folder}/`),
			text,
		]),
	);
	files[EXCEPTIONS] = [];
	files[`${source}build/config.mjs`] = {
		scripts,
		...(includeDeferred
			? {
					dist: {
						files: [scripts.out],
						deferredFiles: `${site}/deferred.json`,
					},
				}
			: {}),
	};
	files[scripts.entry] = "export const entry = true;";
	files[`${folder}/${scripts.out}`] = NORMAL_BUNDLE;
	if (includeDeferred) {
		files[scripts.deferred.entry] = "export const deferred = true;";
		files[`${folder}/${scripts.deferred.out}`] = DEFERRED_BUNDLE;
	}
	const inventory = buildInventoryPath(
		folder,
		BUILT_EVIDENCE.layout.buildInventoryFile,
	);
	const writeInventory = () => {
		files[inventory] = JSON.stringify({
			hashes: Object.fromEntries(
				Object.entries(files)
					.filter(([file]) => file.startsWith(`${folder}/`))
					.map(([file, text]) => [
						file.slice(folder.length + 1),
						buildFileHash(text),
					]),
			),
		});
	};
	if (assembled) writeInventory();
	const inspect = (options = {}) => {
		const {
			readModule = buildSourceModuleReader(),
			resolveRoot = () => root,
			emittedModules,
		} = options;
		const args = assembled ? [site, "--assembled=assembly"] : [site];
		const context = buildCheckValues(files, site);
		return inspectSourceLinks(files, {
			args,
			readRepositoryRoot: resolveRoot,
			renderSources: (input, evidence, renderOptions) =>
				renderBrowserSources(input, evidence, { ...renderOptions, readModule }),
			readInventory: () => JSON.parse(files[inventory]),
			listModulePaths: (path, entry) =>
				listBrowserModulePaths(path, entry, {
					sourceFolder: context.sourceFolder,
					readSource: (file) => {
						if (!Object.hasOwn(files, file))
							throw Error(`missing browser module ${file}`);
						return files[file];
					},
				}),
			buildBundle: (_root, _site, { buildOptions }) => ({
				text: isReviewAddressMode(buildOptions.environment)
					? REVIEW_BUNDLE
					: NORMAL_BUNDLE,
				emittedModules,
			}),
		});
	};
	const readAssemblyAsset = (path) => files[join(folder, path)];
	const writeAssemblyAsset = (path, content) => {
		files[join(folder, path)] = content;
	};
	const writeInventoryText = (content) => {
		files[inventory] = content;
	};
	const removeInventory = () => {
		delete files[inventory];
	};
	return {
		files,
		scripts,
		folder,
		root,
		inspect,
		readAssemblyAsset,
		writeAssemblyAsset,
		writeInventory,
		writeInventoryText,
		removeInventory,
		reviewBundle: REVIEW_BUNDLE,
	};
};
