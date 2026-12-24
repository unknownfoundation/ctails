// Validate the selected products before a check starts comparing their output.
import { join } from "node:path";
import {
	readSiteBuildSettings,
	SITE_REGISTRY_PATH,
} from "../../../src/shared/build/places.mjs";

export const readCheckBuildSettings = (
	{ root, sourceFolder, distFolder, layout, selectedProducts, hasPath },
	{
		products = selectedProducts,
		readRequirements = () => ({}),
		readSettings = readSiteBuildSettings,
	} = {},
) => {
	const settingsByProduct = new Map();
	const hasRegistry = hasPath(join(root, SITE_REGISTRY_PATH));

	for (const product of products) {
		const config = join(root, sourceFolder, product, layout.pageSettings);

		if (!(hasRegistry || hasPath(config))) continue;

		const result = readSettings({
			product,
			root,
			distributionFolder: distFolder,
			requirements: readRequirements(product),
		});
		if ("failure" in result) {
			if ("missing" in result.failure && !hasPath(config)) continue;

			return result;
		}
		settingsByProduct.set(product, result.settings);
	}

	return { settingsByProduct };
};

export const buildSettingsFailureReport = (
	check,
	{ product, field, reason },
) => {
	return {
		lines: [
			check +
				": " +
				product +
				": invalid build settings: " +
				field +
				" " +
				reason,
			`${check}: 1 finding`,
		],
		code: 1,
	};
};
