// The checked AWS links and bundled asset notices in each product's About.
import { formatHtmlText } from "../markup/escape.mjs";
import {
	buildBundledAssetCredits,
	readLicenceWordKey,
} from "./bundled-credits.mjs";

// Sites supply raw locale text. The family escapes it when writing the labelled spans.
const renderCreditWord = (readWord, key) =>
	`<span data-label="${formatHtmlText(key)}">${formatHtmlText(readWord(key))}</span>`;

const renderCreditParagraph = (text, notice) =>
	`<p${notice ? ` data-notice="${notice}"` : ""}>${text}</p>`;

export const renderAwsDocumentation = ({
	aws,
	readWord,
	outLink: renderNewTabLink,
}) => {
	return renderCreditParagraph(
		[
			renderNewTabLink(
				aws.documentation,
				renderCreditWord(readWord, "credits.documentation"),
				"credits.documentation",
			),
			renderNewTabLink(
				aws.glossary,
				renderCreditWord(readWord, "attribution.glossary"),
				"attribution.glossary",
			),
			renderNewTabLink(
				aws.lifecycle_changes,
				renderCreditWord(readWord, "attribution.lifecycle"),
				"attribution.lifecycle",
			),
		].join(" "),
	);
};

export const renderAwsLicences = ({
	aws,
	readWord,
	licenceWordKey = "credits.textLicence",
	outLink: renderNewTabLink,
}) => {
	return (
		renderCreditParagraph(
			renderCreditWord(readWord, licenceWordKey) +
				" " +
				renderNewTabLink(
					aws.documentation_licence,
					renderCreditWord(readWord, "credits.ownLicence"),
					"credits.ownLicence",
				),
			"text-licence",
		) +
		renderCreditParagraph(
			renderCreditWord(readWord, "credits.awsMarks") +
				" " +
				renderNewTabLink(
					aws.trademark_guidelines,
					renderCreditWord(readWord, "credits.trademarkGuidelines"),
					"credits.trademarkGuidelines",
				),
			"marks",
		) +
		renderCreditParagraph(
			renderCreditWord(readWord, "credits.codeLicence"),
			"code-licence",
		)
	);
};

export const renderBundledCredits = ({
	product,
	aws,
	assets,
	readWord,
	outLink: renderNewTabLink,
}) => {
	const renderAssetField = (asset, key) =>
		`<span data-field="${formatHtmlText(product)}/index.json#bundled_assets[id=${formatHtmlText(asset.id)}].${key}">${formatHtmlText(asset[key])}</span>`;
	const renderLicenceLink = (asset) => {
		return renderNewTabLink(
			asset.licence_address,
			renderCreditWord(readWord, readLicenceWordKey(asset)),
		);
	};
	const {
		icon,
		hasOwnIconSource,
		hasOwnIconLicence,
		fontRows,
		first,
		hasSharedLicence,
	} = buildBundledAssetCredits(assets, aws);
	const contract = renderNewTabLink(
		aws.architecture_icons,
		renderCreditWord(readWord, "credits.architectureIcons"),
		"credits.architectureIcons",
	);
	const iconSource = hasOwnIconSource
		? " " +
			renderNewTabLink(
				icon.source_address,
				renderCreditWord(readWord, "attribution.iconsPackage"),
				"attribution.iconsPackage",
			)
		: "";
	const iconLicence = hasOwnIconLicence ? ` ${renderLicenceLink(icon)}` : "";
	const terms = renderNewTabLink(
		aws.site_terms,
		renderCreditWord(readWord, "attribution.siteTerms"),
		"attribution.siteTerms",
	);
	const renderAssetCredit = (asset) =>
		asset.credit ? ` ${renderAssetField(asset, "credit")}` : "";
	const icons = renderCreditParagraph(
		renderCreditWord(readWord, "credits.iconsUse") +
			" " +
			contract +
			iconSource +
			iconLicence +
			" " +
			terms +
			(icon ? renderAssetCredit(icon) : ""),
		"icons",
	);

	if (!first) return icons;

	const heading =
		renderCreditWord(readWord, "attribution.fonts") +
		(hasSharedLicence ? ` ${renderLicenceLink(first)}` : "");
	const rows = [];

	for (const { asset, nameKey } of fontRows) {
		const source = renderNewTabLink(
			asset.source_address,
			nameKey
				? renderCreditWord(readWord, nameKey)
				: renderAssetField(asset, "id"),
		);

		rows.push(
			renderCreditParagraph(
				source +
					(hasSharedLicence ? "" : ` ${renderLicenceLink(asset)}`) +
					renderAssetCredit(asset),
			),
		);
	}

	return renderCreditParagraph(heading) + rows.join("") + icons;
};
