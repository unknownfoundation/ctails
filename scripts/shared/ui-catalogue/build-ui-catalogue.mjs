import { buildSourceFileReader } from "../../../src/shared/build/source-files.mjs";
import { buildSpecimens } from "./build-specimens.mjs";
import { readCatalogueStyles } from "./read-styles.mjs";
import { compareGeometry } from "./compare-geometry.mjs";
import { checkSpecimens } from "./check-specimens.mjs";
import { renderCatalogue } from "./render-catalogue.mjs";

export const CATALOGUE_PATH = "docs/ui/index.html";

export const buildUiCatalogue = async (
	root,
	{ readStyles = readCatalogueStyles, buildRows = buildSpecimens } = {},
) => {
	const sources = buildSourceFileReader(root);
	const { products, familyStyles, conditions, fonts } = await readStyles(root);
	if (!(products.length && Object.keys(familyStyles).length))
		throw new Error("no sites or family styles found");
	for (const product of products)
		product.rows = buildRows({
			product: product.product,
			read: (path) => sources.read(path, "utf8"),
			embedAsset: (path) =>
				"data:image/svg+xml;base64," + sources.read(path).toString("base64"),
		});
	const allRows = products.map((site) => site.rows);
	const findings = checkSpecimens(familyStyles, allRows);
	if (findings.length)
		return { findings, count: Object.keys(familyStyles).length };
	const rows = products[0].rows;
	const differences = compareGeometry(familyStyles, rows, products);
	const { html, counts } = renderCatalogue({
		products,
		rows,
		differences,
		conditions,
		fonts,
	});
	return {
		findings,
		count: Object.keys(familyStyles).length,
		html,
		counts,
		differences,
	};
};
