// Validates product records against their schemas and checks identities, counts, links and artwork across records.
// Products: feature convertedRecords
// Usage: [<product>] [--root=<folder>]
import { writeOutputReport } from "../../shared/repository/output-lines.mjs";
import { AWS_CREDIT_RECORDS } from "./credit-records.mjs";
import { PRODUCT_RECORDS } from "./settings.mjs";
import { buildCheckContext } from "../../shared/repository/build-check-context.mjs";
import { CHECK_CONTEXT } from "../../shared/config/check-context.mjs";
import { buildSourceFileReader } from "../../../src/shared/build/source-files.mjs";
import { readProduct } from "./read-record-files.mjs";
import { checkRelations } from "./check-record-relations.mjs";
import { readSoupCatalogue, checkSoup } from "./check-cloudsoup.mjs";
import { checkBalloon } from "./check-balloon.mjs";
import { checkForest } from "./check-forest.mjs";
import { readSunset, checkSunset } from "./check-cloudsunset.mjs";
import { checkSharedRecords } from "./check-shared-records.mjs";

const checks = {
	reference: checkSoup,
	quiz: checkBalloon,
	deck: checkForest,
	register: checkSunset,
};

const readRecordEvidence = (
	{ root, selectedProducts, selectedProduct },
	sources,
	findings,
) => {
	const products = new Map();
	let files = 0;
	let schemas = 0;
	const options = { findings, settings: PRODUCT_RECORDS, sources };
	for (const product of selectedProducts) {
		const result = readProduct(root, product, options);
		products.set(product, result);
		files += result.fileCount;
		schemas += result.schemaCount;
	}
	const peers = Object.hasOwn(PRODUCT_RECORDS.dependencies, selectedProduct)
		? PRODUCT_RECORDS.dependencies[selectedProduct]
		: [];
	for (const product of peers)
		products.set(product, readProduct(root, product, options));
	return { products, files, schemas };
};

export const runProductRecords = (
	context,
	{ sources = buildSourceFileReader(context.root), readIconAsset } = {},
) => {
	const { root, selectedProducts, selectedProduct, formatCheckSummary } =
		context;
	const findings = [];
	const { products, files, schemas } = readRecordEvidence(
		context,
		sources,
		findings,
	);
	const reader = checkRelations(root, products, {
		findings,
		settings: PRODUCT_RECORDS,
		sources,
		readIconAsset,
	});
	const soup = readSoupCatalogue(reader);
	const sunset = readSunset(reader);
	for (const product of selectedProducts) {
		checks[PRODUCT_RECORDS.products[product]?.kind]?.(reader, soup, sunset);
		checkSharedRecords(reader, soup, {
			product,
			creditRecords: AWS_CREDIT_RECORDS,
		});
	}
	return formatCheckSummary("product-records", findings, {
		reads: [
			[files, "record files", "the selected products contain no record files"],
			[schemas, "schemas", "the selected products contain no schemas"],
			[reader.count(), "record rules", undefined, "checked"],
		],
		reportOptions: {
			scope: selectedProduct,
			sourceFiles: sources.countReads(CHECK_CONTEXT.authoredRoots),
		},
	});
};

if (import.meta.main) {
	const context = buildCheckContext(process.argv.slice(2), CHECK_CONTEXT);
	process.exitCode = writeOutputReport(runProductRecords(context));
}
