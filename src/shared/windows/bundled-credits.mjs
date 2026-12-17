// Group asset credits before drawing; lookup failures stay at the requested licence.
const ICONS = "architecture-icons";
const FONT_WORDS = {
	"atkinson-hyperlegible": "atkinson",
	besley: "besley",
	fraunces: "fraunces",
	fredoka: "fredoka",
	outfit: "outfit",
	"source-serif-4": "sourceSerif",
};
const LICENCE_WORDS = {
	"aws-icon-terms": "credits.architectureIcons",
	"cc-by-4.0": "attributionLicence",
	"cc-by-sa-4.0": "credits.ownLicence",
	mit: "mitLicence",
	"ofl-1.1": "credits.facesLicence",
};

export const buildBundledAssetCredits = (assets, aws) => {
	const icon = assets.find((asset) => asset.id === ICONS);

	if (!icon) throw new Error("Missing Architecture Icons credit");

	const fonts = assets.filter((asset) => asset.id !== ICONS);
	const first = fonts[0];

	return {
		icon,
		hasOwnIconSource: icon.source_address !== aws.architecture_icons,
		hasOwnIconLicence: icon.licence_address !== aws.architecture_icons,
		fontRows: listFontRows(fonts),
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

const readFontWordKey = (asset) => {
	const key = FONT_WORDS[asset.id];

	return key ? `attribution.${key}` : null;
};

function* listFontRows(fonts) {
	for (const asset of fonts) yield { asset, nameKey: readFontWordKey(asset) };
}

export const readLicenceWordKey = (asset) => {
	const key = LICENCE_WORDS[asset.licence];

	if (!key) throw new Error(`Unknown asset licence ${asset.licence}`);

	return key.includes(".") ? key : `attribution.${key}`;
};
