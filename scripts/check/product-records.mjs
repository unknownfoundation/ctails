// Checks converted records against schemas, related records and indexed counts. A focused check requires the related product’s data. The pinned conversion checks exact game budgets.
// Reads the four raw data trees. Checks local identities, links and counts without rebuilding the files.
// Focused runs require their reference product's data. The file and schema counts describe the selected product.
// Producer-only field values and source order are covered by the integration conversion and provenance checks.
// Products: cloudballoon, cloudforest, cloudsoup, cloudsunset
//   node scripts/check/product-records.mjs [<product>] [--root=<folder>]
import { PUBLIC_PRODUCTS } from "../build/places.mjs";
import { ROOT, only, summarize } from "./lib.mjs";
import { openSourceFiles } from "../repository/source-files.mjs";
import { readProduct } from "./product-records/files.mjs";
import { relations } from "./product-records/relations.mjs";
import { soupCatalogue, checkSoup } from "./product-records/cloudsoup.mjs";
import { checkBalloon } from "./product-records/cloudballoon.mjs";
import { checkForest } from "./product-records/cloudforest.mjs";
import { readSunset, checkSunset } from "./product-records/cloudsunset.mjs";
import { checkSharedRecords } from "./product-records/shared-records.mjs";

const findings = [];
const products = new Map();
const selected = only
	? PUBLIC_PRODUCTS.filter((product) => product === only)
	: PUBLIC_PRODUCTS;
const dependencies = {
	cloudballoon: ["cloudsoup"],
	cloudforest: ["cloudsoup"],
	cloudsoup: ["cloudsunset"],
	cloudsunset: ["cloudsoup"],
};
let files = 0;
let schemas = 0;
for (const product of selected) {
	const result = readProduct(ROOT, product, findings);
	products.set(product, result);
	files += result.fileCount;
	schemas += result.schemaCount;
}
for (const product of Object.hasOwn(dependencies, only)
	? dependencies[only]
	: []) {
	products.set(product, readProduct(ROOT, product, findings));
}

const reader = relations(ROOT, products, findings);
const soup = soupCatalogue(reader);
const sunset = readSunset(reader);
const checks = {
	cloudsoup: checkSoup,
	cloudballoon: checkBalloon,
	cloudforest: checkForest,
	cloudsunset: checkSunset,
};
for (const product of selected) {
	checks[product](reader, soup, sunset);
	checkSharedRecords(reader, soup, product);
}

const { lines, code } = summarize(
	"product-records",
	findings,
	[
		[files, "data files", "the selected products contain no data JSON"],
		[schemas, "schemas", "the selected products contain no schemas"],
		[reader.count(), "record rules", undefined, "checked"],
	],
	only,
	openSourceFiles(ROOT).countReads(),
);
for (const line of lines) console.log(line);
process.exitCode = code;
