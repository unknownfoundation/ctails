// A registered service icon needs a reader-facing use to justify delivery.
// Usage: [<site>] [--root=<folder>]
import {
	readSourceRecord,
	resolveSourceRecordPath,
} from "../../src/shared/build/source-record.mjs";
import {
	buildSettingsFailureReport,
	readCheckBuildSettings,
} from "./build-settings/read-build-settings.mjs";
import { writeOutputReport } from "../shared/repository/output-lines.mjs";
import { COMMAND_PATHS } from "./check-policies/settings.mjs";
import { BUILT_CHECK_CONTEXT } from "./built-evidence/settings.mjs";
import { REPOSITORY_LAYOUT } from "../shared/config/repository-layout.mjs";
import { buildCheckContext } from "../shared/repository/build-check-context.mjs";
import { createHash } from "node:crypto";
import { dirname, join, relative, resolve, sep } from "node:path";
import { calculateFirstLoadWeight } from "../shared/delivery/first-load-weight.mjs";
import {
	readDist,
	readParts,
	readBuiltCheckContext,
} from "./built-evidence/read-built-evidence.mjs";
import {
	listMarkupNodes as elements,
	parseHtml,
} from "../../src/shared/build/html.mjs";
import { resolvePartMarkup } from "./built-evidence/read-parts.mjs";
import { ICON_DIRECTORY } from "../../src/shared/consts/icon-paths.mjs";
import {
	FAMILY_OUTPUT_FOLDER,
	FAMILY_ADDRESS,
} from "../../src/shared/build/places.mjs";

const QUERY_OR_FRAGMENT = /[?#]/;

const EXTERNAL_ICON_URL_PREFIX = /^(?:[\w+.-]+:|\/\/)/;

const ICONS = join(COMMAND_PATHS.familyOutputFolder, COMMAND_PATHS.iconsFolder);

const ICON_PATH = new RegExp(
	`(?:^|/)${FAMILY_OUTPUT_FOLDER}/${ICON_DIRECTORY}/.+\\.svg$`,
);

const AWS_SYMBOL = /^a-/;

const EMBEDDED_SVG = "data:image/svg+xml;base64,";

const resolveSha256Digest = (bytes) =>
	createHash("sha256").update(bytes).digest("hex");

const isSvgFile = (name) => name.endsWith(".svg");

const isMarkupFile = (name) => isSvgFile(name) || name.endsWith(".html");

const readMarkupIconFacts = (tree, recordIcon) => {
	const symbols = [];
	const references = new Set();

	for (const { name, attributes, line } of elements(tree)) {
		if (name === "symbol" && AWS_SYMBOL.test(attributes.id ?? ""))
			symbols.push({ id: attributes.id, line });
		if (name === "use") {
			const href = attributes.href ?? attributes["xlink:href"];
			if (href?.startsWith("#")) references.add(href.slice(1));
		}
		if (name === "img") recordIcon(attributes.src ?? "");
		if (attributes?.["data-icon"])
			recordIcon(
				`${FAMILY_ADDRESS}${ICON_DIRECTORY}/${attributes["data-icon"]}.svg`,
			);
	}

	return { symbols, references };
};

const checkMarkup = ({ path, tree }, recordIcon, { usedSymbols, evidence }) => {
	const { symbols, references } = readMarkupIconFacts(tree, recordIcon);

	for (const { id, line } of symbols) {
		if (references.has(id)) usedSymbols.add(id);
		else evidence.findings.push(`${path}:${line}: no page uses symbol #${id}`);
	}
	evidence.symbolsRead += symbols.length;
};

const checkPages = (dist, pages, { parts, product, context, evidence }) => {
	evidence.pagesRead += pages.length;

	const dependencies = new Map();
	const referencedIcons = new Set();
	const usedSymbols = new Set();
	const runtimeReferences = new Set();
	const { root, readFirstLoad = calculateFirstLoadWeight } = context;

	const writeIconReference = (url, from, references = referencedIcons) => {
		if (url.startsWith(EMBEDDED_SVG)) {
			evidence.embeddedIcons.add(
				resolveSha256Digest(
					Buffer.from(url.slice(EMBEDDED_SVG.length), "base64"),
				),
			);

			return;
		}

		const address = url.split(QUERY_OR_FRAGMENT)[0];

		if (!ICON_PATH.test(address) || EXTERNAL_ICON_URL_PREFIX.test(address))
			return;

		const target = address.startsWith("/")
			? join(dist, address)
			: resolve(dirname(from), address);

		if (target.startsWith(dist + sep)) references.add(relative(dist, target));
	};

	for (const page of pages) {
		const file = join(root, page.path);
		checkMarkup(page, (url) => writeIconReference(url, file), {
			usedSymbols,
			evidence,
		});
		const { sizes } = readFirstLoad(file, { dist, dependencies });
		for (const path of sizes.keys()) {
			const at = relative(dist, path);
			if (ICON_PATH.test(at)) referencedIcons.add(at);
		}
	}

	if (parts.length) {
		const home = join(dist, product, REPOSITORY_LAYOUT.landingPage);
		for (const part of parts)
			checkMarkup(
				part,
				(url) => writeIconReference(url, home, runtimeReferences),
				{ usedSymbols, evidence },
			);
		for (const at of runtimeReferences) {
			referencedIcons.add(at);
		}
	}

	return { referenced: referencedIcons, usedSymbols };
};

const checkFiles = (dist, context, evidence) => {
	const {
		listGeneratedFiles,
		hasPath,
		readBytes,
		resolveRelativePath,
		selectedProduct,
	} = context;
	const {
		findings,
		sourceIcons,
		allReferences: referenced,
		referencedSources,
	} = evidence;
	const builtIconPaths = listGeneratedFiles(
		join(dist, ICONS),
		isSvgFile,
	).filter((path) => !selectedProduct || referenced.has(relative(dist, path)));

	evidence.builtIcons += builtIconPaths.length;
	for (const path of builtIconPaths) {
		const at = relative(dist, path);
		const source = sourceIcons.get(at);
		if (!referenced.has(at))
			findings.push(`${resolveRelativePath(path)}: no page uses this icon`);
		if (!source) continue;
		if (referenced.has(at)) referencedSources.add(at);
		if (!readBytes(path).equals(readBytes(source)))
			findings.push(
				`${resolveRelativePath(path)}: differs from the source artwork`,
			);
	}
	for (const at of referenced) {
		if (!hasPath(join(dist, at)))
			findings.push(`${resolveRelativePath(dist)}: missing built icon ${at}`);
	}
};

const checkProduct = (product, context, inputs) => {
	const {
		root,
		selectedProduct,
		hasPath,
		listCheckFiles,
		readFileText,
		resolveRelativePath,
	} = context;
	const { buildSettings, resolvePartSettings, reviewBuild, dist, evidence } =
		inputs;
	const { findings, allReferences } = evidence;
	const productSourceFolder = join(
		root,
		REPOSITORY_LAYOUT.sourceFolder,
		product,
	);
	const { pages, assets } = readDist(product, context, { reviewBuild });
	const hasBuild = hasPath(
		join(productSourceFolder, REPOSITORY_LAYOUT.pageSettings),
	);
	if (!pages.length && (selectedProduct || hasBuild))
		findings.push(`${product}: no built page`);
	const parts = hasBuild
		? readParts(product, assets, {
				buildSettings: buildSettings.get(product),
				markup: resolvePartMarkup,
				resolvePartSettings,
				partChecks: {
					context: readBuiltCheckContext(product, context),
					findings,
					checkContext: context,
				},
			}).documents
		: [];
	const { referenced, usedSymbols } = checkPages(dist, pages, {
		parts,
		product,
		context,
		evidence,
	});
	for (const at of referenced) allReferences.add(at);
	for (const file of listCheckFiles(
		join(productSourceFolder, REPOSITORY_LAYOUT.assetFolder),
		isMarkupFile,
	)) {
		for (const { name, attributes, line } of elements(
			parseHtml(readFileText(file)),
		)) {
			if (name !== "symbol" || !AWS_SYMBOL.test(attributes.id ?? "")) continue;
			evidence.symbolsRead++;
			if (!usedSymbols.has(attributes.id))
				findings.push(
					`${resolveRelativePath(file)}:${line}: no page uses symbol #${attributes.id}`,
				);
		}
	}
};

const checkSourceIcons = (context, evidence) => {
	const { root, hasPath, readFileText, readBytes, resolveRelativePath } =
		context;
	const { findings, sourceIcons, referencedSources, embeddedIcons } = evidence;
	const manifest = resolveSourceRecordPath(
		join(
			root,
			REPOSITORY_LAYOUT.familyFolder,
			REPOSITORY_LAYOUT.configurationFolder,
			COMMAND_PATHS.awsIconManifestName,
		),
		hasPath,
	);
	const hashes = hasPath(manifest)
		? readSourceRecord(readFileText(manifest))?.files
		: null;
	if (
		[...sourceIcons.keys()].some((at) =>
			at.startsWith(join(ICONS, COMMAND_PATHS.awsFolder) + sep),
		) &&
		(!hashes || typeof hashes !== "object" || Array.isArray(hashes))
	) {
		findings.push(
			`${resolveRelativePath(manifest)}: missing package digest authority`,
		);
	}
	for (const [at, path] of sourceIcons) {
		const hash = resolveSha256Digest(readBytes(path));
		if (!(referencedSources.has(at) || embeddedIcons.has(hash)))
			findings.push(`${resolveRelativePath(path)}: no page uses this icon`);
		if (
			hashes &&
			at.startsWith(join(ICONS, COMMAND_PATHS.awsFolder) + sep) &&
			hashes[relative(join(ICONS, COMMAND_PATHS.awsFolder), at)] !== hash
		) {
			findings.push(
				`${resolveRelativePath(path)}: differs from the package digest`,
			);
		}
	}
};

export const runServiceIcons = (
	context,
	{ readSettings, resolvePartSettings, reviewBuild = false } = {},
) => {
	const buildSettingsResult = readCheckBuildSettings(context, { readSettings });
	if ("failure" in buildSettingsResult)
		return buildSettingsFailureReport(
			"service-icons",
			buildSettingsResult.failure,
		);
	const buildSettings = buildSettingsResult.settingsByProduct;
	const {
		root,
		listCheckFiles,
		selectedProducts,
		selectedProduct,
		buildCheckReport,
	} = context;
	const source = join(
		root,
		REPOSITORY_LAYOUT.familyFolder,
		REPOSITORY_LAYOUT.assetFolder,
		COMMAND_PATHS.iconsFolder,
	);
	const sourceIcons = new Map(
		listCheckFiles(source, isSvgFile).map((path) => [
			join(ICONS, relative(source, path)),
			path,
		]),
	);
	const evidence = {
		findings: [],
		sourceIcons,
		embeddedIcons: new Set(),
		referencedSources: new Set(),
		allReferences: new Set(),
		pagesRead: 0,
		builtIcons: 0,
		symbolsRead: 0,
	};
	const dist = join(root, REPOSITORY_LAYOUT.distributionFolder);
	for (const product of selectedProducts)
		checkProduct(product, context, {
			buildSettings,
			resolvePartSettings,
			reviewBuild,
			dist,
			evidence,
		});
	checkFiles(dist, context, evidence);
	if (!selectedProduct) checkSourceIcons(context, evidence);

	return buildCheckReport("service-icons", evidence.findings, [
		[
			evidence.pagesRead,
			"built pages",
			"no built page (build the sites first)",
		],
		[sourceIcons.size, "source icons", "no service icon source files"],
		[evidence.builtIcons, "built icons"],
		[evidence.symbolsRead, "symbols"],
	]);
};

if (import.meta.main) {
	const args = process.argv.slice(2);
	const context = buildCheckContext(args, BUILT_CHECK_CONTEXT);
	process.exitCode = writeOutputReport(
		runServiceIcons(context, { reviewBuild: args.includes("--review-build") }),
	);
}
