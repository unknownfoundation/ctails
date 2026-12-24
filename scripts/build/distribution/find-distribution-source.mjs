// Copied assets need a source owner that agrees with their public address.
import { join } from "node:path";
import { readSiteRegistry } from "../../../src/shared/build/places.mjs";

export const resolveDistSource = (
	root,
	product,
	{
		assets,
		delivery,
		familyOutput,
		availableProducts = [],
		registry = readSiteRegistry(root),
	},
) => {
	const {
		SITES: registrationsByProduct,
		FAMILY_FOLDER,
		SOURCE_FOLDER,
	} = registry;
	const publicProducts = Object.keys(registrationsByProduct);
	const familyRoot = join(root, FAMILY_FOLDER);
	const dist = join(root, delivery.folder);
	const paths = [
		...Object.entries(delivery.licenceSources).map(([at, file]) => [
			at,
			join(root, file),
		]),
		...Object.values(assets).map(({ source, delivered }) => [
			delivered,
			join(familyRoot, source),
		]),
		[familyOutput + "/", familyRoot],
		[`${product}/`, join(root, SOURCE_FOLDER, product)],
		...publicProducts
			.filter(
				(candidateProduct) =>
					candidateProduct !== product &&
					availableProducts.includes(candidateProduct),
			)
			.map((candidateProduct) => [
				`${candidateProduct}/`,
				join(dist, candidateProduct),
			]),
	];

	return (at) => {
		for (const [prefix, folder] of paths)
			if (prefix.endsWith("/") ? at.startsWith(prefix) : at === prefix) {
				return prefix.endsWith("/")
					? join(folder, at.slice(prefix.length))
					: folder;
			}

		return null;
	};
};
