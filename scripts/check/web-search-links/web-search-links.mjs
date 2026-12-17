// Search links belong beside their declared reader-facing facts and use the shared destination rule.
// Usage: [<site>] [--root=<folder>]
import {
	buildSettingsFailureReport,
	readCheckBuildSettings,
} from "../build-settings/read-build-settings.mjs";
import { writeOutputReport } from "../../shared/repository/output-lines.mjs";
import { WEB_SEARCH_CONFIG_PATH, WEB_SEARCH_PLACEMENT } from "./settings.mjs";
import { BUILT_CHECK_CONTEXT } from "../built-evidence/settings.mjs";
import { buildCheckContext } from "../../shared/repository/build-check-context.mjs";
import { join } from "node:path";
import { pathToFileURL } from "node:url";
import { SITE_REGISTRY_PATH } from "../../../src/shared/build/places.mjs";
import { readFamilyWord } from "../../../src/shared/build/words.mjs";
import {
	readDist,
	readParts,
	readBuiltCheckContext,
} from "../built-evidence/read-built-evidence.mjs";
import { buildSourceFileReader } from "../../../src/shared/build/source-files.mjs";
import { resolvePartMarkup } from "../built-evidence/read-parts.mjs";
import {
	checkWebSearchHost,
	checkWebSearchPlacement,
} from "./read-search-links.mjs";

const SEARCH_LINK_SCAN_EXTENSION = /\.(?:m?js|json|html|css|md|py)$/;
const DESIGN_SYSTEM_DOCUMENT_PATH = /^docs\/[^/]+\/ui-design-system\.html$/;

const readPhysicalSearchConfig = (root) =>
	import(
		pathToFileURL(buildSourceFileReader(root).locate(WEB_SEARCH_CONFIG_PATH))
	);

const readSearchPlacement = async (
	{ root, hasPath },
	{ readConfig = readPhysicalSearchConfig, readWord = readFamilyWord },
) => {
	const {
		WEB_SEARCH_URL_PREFIX: search,
		WEB_SEARCH_ENABLED: enabled,
		WEB_SEARCH_MAX_LENGTH: maximumLength,
	} = await readConfig(root);
	const wordsRoot = hasPath(join(root, SITE_REGISTRY_PATH)) ? root : undefined;
	const readWebSearchWord = (key) => readWord(key, wordsRoot) ?? readWord(key);
	return {
		search,
		enabled,
		maximumLength,
		label: readWebSearchWord("search.webSearch.label"),
		newTab: readWebSearchWord("common.newTab"),
	};
};

const checkDocuments = (product, documents, { placement, findings }) => {
	for (const { path, tree } of documents) {
		findings.push(
			...checkWebSearchPlacement(
				{ site: product, tree, ...placement },
				WEB_SEARCH_PLACEMENT,
			).map((fault) => path + ":" + fault),
		);
	}
};

const readSearchSource = ({
	root,
	listCheckFiles,
	resolveRelativePath,
	readFileText,
}) =>
	listCheckFiles(root, (name) => SEARCH_LINK_SCAN_EXTENSION.test(name))
		.map((file) => ({
			path: resolveRelativePath(file),
			text: readFileText(file),
		}))
		// Generated reference pages contain the renderer’s output inside their specimen payload.
		.filter(({ path }) => !DESIGN_SYSTEM_DOCUMENT_PATH.test(path));

export const runWebSearchLinks = async (
	checkContext,
	{
		readSettings,
		readConfig,
		readWord,
		reviewBuild = false,
		resolvePartSettings,
	} = {},
) => {
	const buildSettingsResult = readCheckBuildSettings(checkContext, {
		readSettings,
	});
	if ("failure" in buildSettingsResult)
		return buildSettingsFailureReport(
			"web-search-links",
			buildSettingsResult.failure,
		);
	const { settingsByProduct: buildSettings } = buildSettingsResult;
	const { selectedProducts, buildCheckReport } = checkContext;
	const placement = await readSearchPlacement(checkContext, {
		readConfig,
		readWord,
	});
	const files = readSearchSource(checkContext);
	const findings = checkWebSearchHost(
		files,
		new URL(placement.search).hostname,
		WEB_SEARCH_CONFIG_PATH,
	);
	let pages = 0;
	let fragments = 0;

	for (const product of selectedProducts) {
		const built = readDist(product, checkContext, { reviewBuild });
		if (!built.pages.length) findings.push(product + ": no built pages");
		pages += built.pages.length;
		checkDocuments(product, built.pages, { placement, findings });
		const settings = buildSettings.get(product);
		if (settings?.parts?.areaRecords) {
			const parts = readParts(product, built.assets, {
				buildSettings: settings,
				markup: resolvePartMarkup,
				resolvePartSettings,
				partChecks: {
					context: readBuiltCheckContext(product, checkContext),
					findings,
					checkContext,
				},
			});
			fragments += parts.documents.length;
			checkDocuments(product, parts.documents, { placement, findings });
		}
	}
	return buildCheckReport("web-search-links", findings, [
		[files.length, "source files"],
		[pages, "pages", "build the selected products first"],
		[fragments, "interactive loader fragments"],
	]);
};

if (import.meta.main) {
	const args = process.argv.slice(2);
	const context = buildCheckContext(args, BUILT_CHECK_CONTEXT);
	process.exitCode = writeOutputReport(
		await runWebSearchLinks(context, {
			reviewBuild: args.includes("--review-build"),
		}),
	);
}
