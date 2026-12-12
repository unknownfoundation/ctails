// The checked AWS links and bundled asset notices in each product's About.
import { escapeHtmlValue } from "../../lib/escape.mjs";
import {
	prepareBundledAssets,
	readLicenceWordKey,
	readFontWordKey,
} from "../../lib/bundled-credits.mjs";

const renderCreditParagraph = (text, notice) =>
	`<p${notice ? ` data-notice="${notice}"` : ""}>${text}</p>`;

export function renderAwsDocumentation({
	aws,
	word,
	outLink: renderNewTabLink,
}) {
	return renderCreditParagraph(
		[
			renderNewTabLink(
				aws.documentation,
				word("credits.documentation"),
				"credits.documentation",
			),
			renderNewTabLink(
				aws.glossary,
				word("attribution.glossary"),
				"attribution.glossary",
			),
			renderNewTabLink(
				aws.lifecycle_changes,
				word("attribution.lifecycle"),
				"attribution.lifecycle",
			),
		].join(" "),
	);
}

export function renderAwsLicences({ aws, word, outLink: renderNewTabLink }) {
	return (
		renderCreditParagraph(
			word("credits.textLicence") +
				" " +
				renderNewTabLink(
					aws.documentation_licence,
					word("credits.ownLicence"),
					"credits.ownLicence",
				),
			"text-licence",
		) +
		renderCreditParagraph(
			word("credits.awsMarks") +
				" " +
				renderNewTabLink(
					aws.trademark_guidelines,
					word("credits.trademarkGuidelines"),
					"credits.trademarkGuidelines",
				),
			"marks",
		) +
		renderCreditParagraph(word("credits.codeLicence"), "code-licence")
	);
}

export function renderBundledCredits({
	product,
	aws,
	assets,
	word,
	outLink: renderNewTabLink,
}) {
	const renderAssetField = (asset, key) =>
		`<span data-field="${escapeHtmlValue(product)}/index.json#bundled_assets[id=${escapeHtmlValue(asset.id)}].${key}">${escapeHtmlValue(asset[key])}</span>`;
	const renderLicenceLink = (asset) => {
		return renderNewTabLink(
			asset.licence_address,
			word(readLicenceWordKey(asset)),
		);
	};
	const {
		icon,
		hasOwnIconSource,
		hasOwnIconLicence,
		fonts,
		first,
		hasSharedLicence,
	} = prepareBundledAssets(assets, aws);
	const contract = renderNewTabLink(
		aws.architecture_icons,
		word("credits.architectureIcons"),
		"credits.architectureIcons",
	);
	const iconSource = hasOwnIconSource
		? " " +
			renderNewTabLink(
				icon.source_address,
				word("attribution.iconsPackage"),
				"attribution.iconsPackage",
			)
		: "";
	const iconLicence = hasOwnIconLicence ? " " + renderLicenceLink(icon) : "";
	const terms = renderNewTabLink(
		aws.site_terms,
		word("attribution.siteTerms"),
		"attribution.siteTerms",
	);
	const renderAssetCredit = (asset) =>
		asset.credit ? " " + renderAssetField(asset, "credit") : "";
	const icons = renderCreditParagraph(
		word("credits.iconsUse") +
			" " +
			contract +
			iconSource +
			iconLicence +
			" " +
			terms +
			renderAssetCredit(icon),
		"icons",
	);
	if (!first) return icons;
	const heading =
		word("attribution.fonts") +
		(hasSharedLicence ? " " + renderLicenceLink(first) : "");
	const rows = fonts.map((asset) => {
		const key = readFontWordKey(asset);
		const source = renderNewTabLink(
			asset.source_address,
			key ? word(key) : renderAssetField(asset, "id"),
		);
		return renderCreditParagraph(
			source +
				(hasSharedLicence ? "" : " " + renderLicenceLink(asset)) +
				renderAssetCredit(asset),
		);
	});
	return renderCreditParagraph(heading) + rows.join("") + icons;
}
