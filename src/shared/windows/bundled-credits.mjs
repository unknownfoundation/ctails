// Group asset credits before drawing; lookup failures stay at the requested licence.
import { isAwsHost } from "../sources/source-addresses.mjs";

const ICONS = "architecture-icons";

const fontWords = {
	"atkinson-hyperlegible": "atkinson",
	besley: "besley",
	fraunces: "fraunces",
	fredoka: "fredoka",
	outfit: "outfit",
	"source-serif-4": "sourceSerif",
};

const licenceWords = {
	"aws-icon-terms": "credits.architectureIcons",
	"cc-by-4.0": "attributionLicence",
	"cc-by-sa-4.0": "credits.ownLicence",
	mit: "mitLicence",
	"ofl-1.1": "credits.facesLicence",
};

const readFontWordKey = (asset) => {
	const key = fontWords[asset.id];

	return key ? `attribution.${key}` : null;
};

function* listFontRows(fonts) {
	for (const asset of fonts) yield { asset, nameKey: readFontWordKey(asset) };
}

export const buildBundledAssetCredits = (assets, aws) => {
	const icon = assets.find((asset) => asset.id === ICONS);

	const fonts = assets.filter((asset) => asset.id !== ICONS);
	const first = fonts[0];
	const contractual = new Set(Object.values(aws));
	const hasOwnIconSource = Boolean(
		icon && !contractual.has(icon.source_address),
	);

	return {
		icon,
		hasOwnIconSource,
		hasOwnIconLicence:
			Boolean(icon) &&
			!contractual.has(icon.licence_address) &&
			icon.licence_address !== icon.source_address,
		iconSourceIsAws:
			hasOwnIconSource &&
			isAwsHost(
				new URL(icon.source_address, "https://family.invalid").hostname,
			),
		fontRows: [...listFontRows(fonts)],
		first,
		hasSharedLicence:
			Boolean(first) &&
			fonts.every(
				(asset) =>
					asset.licence === first.licence &&
					asset.licence_address === first.licence_address,
			),
	};
};

export const readLicenceWordKey = (asset) => {
	const key = licenceWords[asset.licence];

	if (!key) throw new Error(`Unknown asset licence ${asset.licence}`);

	return key.includes(".") ? key : `attribution.${key}`;
};

export const buildBundledAssetFieldReference = (product, id, key) =>
	`${product}/index.json#bundled_assets[id=${id}].${key}`;
