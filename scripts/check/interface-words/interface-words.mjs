// Literal interface words belong in locale files so browser text can use the registered keys.
// Usage: [<site>] [--root=<folder>]
import { writeOutputReport } from "../../shared/repository/output-lines.mjs";
import { COMMAND_PATHS } from "../check-policies/settings.mjs";
import { REPOSITORY_LAYOUT } from "../../shared/config/repository-layout.mjs";
import { buildCheckContext } from "../../shared/repository/build-check-context.mjs";
import { CHECK_CONTEXT } from "../../shared/config/check-context.mjs";
import { join } from "node:path";
import { readInterfaceSourceFindings } from "./read-source-words.mjs";

const SOURCE = /\.(?:m?js|html|css)$/;

const DRAWING = /\/(?:assets\/drawings|components)\/.*\.svg$/;

export const checkInterfaceSources = (
	{
		sharedSources,
		productSources,
		buildSources,
		selectedProduct,
		hasSelectedSite,
	},
	buildCheckReport,
) => {
	const sources = [...sharedSources, ...productSources, ...buildSources];
	const findings = readInterfaceSourceFindings(sources);
	if (selectedProduct && !hasSelectedSite)
		findings.push(`${selectedProduct}: unknown site`);
	return buildCheckReport("interface-words", findings, [
		[
			sharedSources.length,
			"shared sources",
			"the family owns shared interface words",
		],
		[productSources.length, "site sources", "the check must read a site"],
		[buildSources.length, "build sources"],
	]);
};

const runInterfaceWords = (args) => {
	const context = buildCheckContext(args, CHECK_CONTEXT);
	const {
		selectedProducts,
		root,
		selectedProduct,
		readFileText,
		resolveRelativePath,
		buildCheckReport,
		listCheckFiles,
	} = context;
	const readPaths = (folder) =>
		listCheckFiles(
			join(root, folder),
			(name, path) => SOURCE.test(name) || DRAWING.test(path),
		);
	const sharedPaths = readPaths(REPOSITORY_LAYOUT.familyFolder);
	const productPaths = selectedProducts.flatMap((product) =>
		readPaths(REPOSITORY_LAYOUT.sourcePrefix + product),
	);
	const buildPaths = readPaths(COMMAND_PATHS.buildFolder).filter(
		(path) => !(path.endsWith(".test.mjs") || path.includes("/fixtures/")),
	);
	const readSources = (paths) =>
		paths.map((path) => ({
			file: resolveRelativePath(path),
			text: readFileText(path),
		}));
	const sharedSources = readSources(sharedPaths);
	const productSources = readSources(productPaths);
	const buildSources = readSources(buildPaths);
	return writeOutputReport(
		checkInterfaceSources(
			{
				sharedSources,
				productSources,
				buildSources,
				selectedProduct,
				hasSelectedSite: selectedProducts.length > 0,
			},
			buildCheckReport,
		),
	);
};

if (import.meta.main)
	process.exitCode = runInterfaceWords(process.argv.slice(2));
