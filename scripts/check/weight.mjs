// Bound page load and deferred parts independently so distributing data into parts cannot hide weight.
// Usage: [<site>] [--root=<folder>]
import { writeOutputReport } from "../shared/repository/output-lines.mjs";
import { buildCheckContext } from "../shared/repository/build-check-context.mjs";
import { CHECK_CONTEXT } from "../shared/config/check-context.mjs";
import {
	buildSettingsFailureReport,
	readCheckBuildSettings,
} from "./build-settings/read-build-settings.mjs";
import { statSync } from "node:fs";
import { createRequire } from "node:module";
import {
	WEIGHT_BUDGETS_FILE,
	REPOSITORY_LAYOUT,
} from "../shared/config/repository-layout.mjs";
import { join } from "node:path";
import { findScriptAddress } from "../shared/delivery/script-addresses.mjs";
import { calculateFirstLoadWeight } from "../shared/delivery/first-load-weight.mjs";
import {
	requireWeightBudgets,
	checkFirstLoadWeights,
	checkPartWeight,
} from "../shared/delivery/write-parts.mjs";
import { resolveParts } from "../../src/shared/build/resolve-parts.mjs";
import { buildPartOutputPath } from "../../src/shared/build/places.mjs";

const readPolicy = createRequire(import.meta.url);

const readBudgets = (root) =>
	readPolicy(join(root, WEIGHT_BUDGETS_FILE)).default;

const readFileSize = (file) =>
	statSync(file).isFile() ? statSync(file).size : undefined;

const checkLoaderWeights = (product, context, input) => {
	const { root, hasPath, resolveRelativePath } = context;
	const {
		dist,
		buildSettings,
		resolvePartSettings,
		readAddress,
		fileSize,
		budgets,
		findings,
	} = input;
	const manifest = join(
		root,
		REPOSITORY_LAYOUT.sourceFolder,
		product,
		REPOSITORY_LAYOUT.pageSettings,
	);
	if (
		!hasPath(manifest) &&
		hasPath(
			join(
				root,
				REPOSITORY_LAYOUT.sourceFolder,
				product,
				REPOSITORY_LAYOUT.pageRegistry,
			),
		)
	)
		findings.push(
			`${resolveRelativePath(manifest)}: missing held site build manifest`,
		);
	const parts = resolvePartSettings(
		root,
		buildSettings?.parts,
		REPOSITORY_LAYOUT.distributionFolder,
	);
	let partsRead = 0;
	for (const { name } of parts?.files ?? []) {
		const file = readAddress(buildPartOutputPath(dist, parts.out, name));
		const bytes = hasPath(file) ? fileSize(file) : undefined;
		if (bytes === undefined)
			findings.push(`missing loader part ${resolveRelativePath(file)}`);
		else {
			partsRead++;
			findings.push(
				...checkPartWeight(resolveRelativePath(file), bytes, budgets),
			);
		}
	}
	return partsRead;
};

const checkPageWeights = (
	product,
	context,
	{ dist, budgets, findings, lines },
) => {
	const {
		resolveRelativePath,
		listGeneratedFiles,
		readFirstLoad = calculateFirstLoadWeight,
	} = context;
	const pages = listGeneratedFiles(join(dist, product), (name) =>
		name.endsWith(".html"),
	);
	const dependencies = new Map();
	let largest = 0,
		largestPage;
	for (const page of pages) {
		const { missing, bytes } = readFirstLoad(page, {
			dist,
			dependencies,
			includeLazyImages: false,
		});
		for (const file of missing)
			findings.push(
				resolveRelativePath(page) +
					": missing local resource " +
					resolveRelativePath(file),
			);
		if (!largestPage || bytes > largest) {
			largest = bytes;
			largestPage = resolveRelativePath(page);
		}
		findings.push(
			...checkFirstLoadWeights(
				[{ page: resolveRelativePath(page), bytes }],
				product,
				budgets,
			),
		);
	}
	if (!pages.length) findings.push(`${product}: no built pages`);
	else
		lines.push(
			`weight: ${product}: ${pages.length} pages, largest ${largest} bytes, ${largestPage}`,
		);
	if (Object.hasOwn(budgets.sites, product)) {
		const { bytes, reason } = budgets.sites[product];
		lines.push(
			`weight: ${product}: first-load budget ${bytes} bytes. ${reason}`,
		);
	}
	return pages.length;
};

export const runWeight = (
	context,
	{
		readSettings,
		readBudgetPolicy = readBudgets,
		resolvePartSettings = resolveParts,
		readAddress = findScriptAddress,
		fileSize = readFileSize,
	} = {},
) => {
	const buildSettingsResult = readCheckBuildSettings(context, { readSettings });
	if ("failure" in buildSettingsResult)
		return buildSettingsFailureReport("weight", buildSettingsResult.failure);
	const { settingsByProduct } = buildSettingsResult;
	const {
		root,
		selectedProduct,
		selectedProducts,
		discoveredProducts,
		buildCheckReport,
	} = context;
	const findings = [];
	const lines = [];
	if (selectedProduct && !discoveredProducts.includes(selectedProduct))
		findings.push(`${selectedProduct}: unknown site`);
	if (!discoveredProducts.length) findings.push("no products discovered");
	const budgets = requireWeightBudgets(
		readBudgetPolicy(root),
		WEIGHT_BUDGETS_FILE,
	);
	const dist = join(root, REPOSITORY_LAYOUT.distributionFolder);
	let pagesRead = 0;
	let partsRead = 0;

	for (const product of selectedProducts) {
		partsRead += checkLoaderWeights(product, context, {
			dist,
			buildSettings: settingsByProduct.get(product),
			resolvePartSettings,
			readAddress,
			fileSize,
			budgets,
			findings,
		});
		pagesRead += checkPageWeights(product, context, {
			dist,
			budgets,
			findings,
			lines,
		});
	}
	const report = buildCheckReport("weight", findings, [
		[pagesRead, "built pages", "build the sites first"],
		[partsRead, "held loader parts"],
	]);
	return { ...report, lines: [...lines, ...report.lines] };
};

if (import.meta.main)
	process.exitCode = writeOutputReport(
		runWeight(buildCheckContext(process.argv.slice(2), CHECK_CONTEXT)),
	);
