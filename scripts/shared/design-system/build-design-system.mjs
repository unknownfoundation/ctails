import { buildSourceFileReader } from "../../../src/shared/build/source-files.mjs";
import { FAMILY_ASSET_PATHS } from "../config/asset-paths.mjs";
import { buildProductSpecimens } from "./build-product-specimens.mjs";
import { buildSpecimens } from "./build-specimens.mjs";
import { checkSpecimens } from "./check-specimens.mjs";
import { compareGeometry } from "./compare-geometry.mjs";
import { readDesignSystemStyles } from "./read-styles.mjs";
import { renderDesignSystem } from "./render-design-system.mjs";

export const buildDesignSystem = async (
	root,
	{
		readStyles = readDesignSystemStyles,
		buildRows = buildSpecimens,
		buildOwnRows = buildProductSpecimens,
	} = {},
) => {
	const sources = buildSourceFileReader(root);
	const { products, familyStyles, conditions, fonts } = await readStyles(root);
	if (!(products.length && Object.keys(familyStyles).length))
		throw new Error("no sites or family styles found");
	for (const product of products) {
		const embedAsset = (path) =>
			`data:image/svg+xml;base64,${sources.read(path).toString("base64")}`;
		product.rows = buildRows({
			product: product.product,
			read: (path) => sources.read(path, "utf8"),
			embedAsset,
		});
		const logo = embedAsset(
			`src/shared/assets/logos/cloud-${product.product.slice("cloud".length)}.svg`,
		);
		product.rows.push(
			...buildOwnRows({ product: product.product, logo }).map((row) => ({
				...row,
				states: row.states.map((state) => ({
					...state,
					markup: state.markup
						.replace(/(<a\b[^>]*?\shref=)"[^"]*"/g, '$1"#specimen"')
						.replace(
							/(src|href)="(?:\.\.\/)*(shared\/.+?)"/g,
							(_match, attribute, asset) => {
								const folder = Object.values(FAMILY_ASSET_PATHS).find(
									({ delivered }) => asset.startsWith(delivered),
								);
								if (!folder)
									throw new Error(`unregistered design system asset ${asset}`);
								return `${attribute}="${embedAsset(`src/shared/${folder.source}${asset.slice(folder.delivered.length)}`)}"`;
							},
						),
				})),
			})),
		);
	}
	const allRows = products.map((site) => site.rows);
	const findings = checkSpecimens(familyStyles, allRows);
	if (findings.length)
		return { findings, count: Object.keys(familyStyles).length, files: {} };
	const sharedRows = products[0].rows.filter((row) => !row.product);
	const rows = [
		...sharedRows,
		...allRows.flat().filter(({ product }) => product),
	];
	for (const product of products) {
		const rowsByName = new Map(product.rows.map((row) => [row.name, row]));
		product.rows = rows.map(
			(row) => rowsByName.get(row.name) ?? { ...row, states: [] },
		);
	}
	const differences = compareGeometry(familyStyles, sharedRows, products);
	const { files, counts } = renderDesignSystem({
		products,
		rows,
		differences,
		conditions,
		fonts,
		description: JSON.parse(
			sources.read(
				"scripts/shared/design-system/design-system-description.json",
				"utf8",
			),
		),
	});
	return {
		findings,
		count: Object.keys(familyStyles).length,
		files,
		counts,
		differences,
	};
};
