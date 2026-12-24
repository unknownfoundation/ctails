// The checked AWS links and bundled asset notices in each product's About.
import { formatHtmlText } from "../markup/escape.mjs";
import {
	buildBundledAssetFieldReference,
	readLicenceWordKey,
} from "./bundled-credits.mjs";

// Sites supply raw locale text. The family escapes it when writing the labelled spans.
const renderCreditWord = (readWord, key) =>
	`<span data-label="${formatHtmlText(key)}">${formatHtmlText(readWord(key))}</span>`;

export const renderCreditParagraph = (text, notice) =>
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

export const renderLicenceNotices = ({
	textLicence,
	licenceLink,
	marks,
	marksLink,
	codeLicence,
}) =>
	renderCreditParagraph(`${textLicence} ${licenceLink}`, "text-licence") +
	renderCreditParagraph(`${marks} ${marksLink}`, "marks") +
	renderCreditParagraph(codeLicence, "code-licence");

export const renderAwsLicences = ({
	aws,
	readWord,
	licenceWordKey = "credits.textLicence",
	outLink: renderNewTabLink,
}) =>
	renderLicenceNotices({
		textLicence: renderCreditWord(readWord, licenceWordKey),
		licenceLink: renderNewTabLink(
			aws.documentation_licence,
			renderCreditWord(readWord, "credits.ownLicence"),
			"credits.ownLicence",
		),
		marks: renderCreditWord(readWord, "credits.awsMarks"),
		marksLink: renderNewTabLink(
			aws.trademark_guidelines,
			renderCreditWord(readWord, "credits.trademarkGuidelines"),
			"credits.trademarkGuidelines",
		),
		codeLicence: renderCreditWord(readWord, "credits.codeLicence"),
	});

export const renderBundledCredits = ({
	product,
	aws,
	credits,
	readWord,
	outLink: renderNewTabLink,
	iconNotice,
}) => {
	const renderAssetField = (asset, key) =>
		`<span data-field="${formatHtmlText(buildBundledAssetFieldReference(product, asset.id, key))}">${formatHtmlText(asset[key])}</span>`;
	const renderLicenceLink = (asset) => {
		const key = readLicenceWordKey(asset);
		return renderNewTabLink(
			asset.licence_address,
			renderCreditWord(readWord, key),
			key,
		);
	};
	const {
		icon,
		hasOwnIconSource,
		hasOwnIconLicence,
		fontRows,
		first,
		hasSharedLicence,
	} = credits;
	const renderIconLink = iconNotice?.sourceLink ?? renderNewTabLink;
	const contract = renderIconLink(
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
	const terms = renderIconLink(
		aws.site_terms,
		renderCreditWord(readWord, "attribution.siteTerms"),
		"attribution.siteTerms",
	);
	const renderAssetCredit = (asset) =>
		asset.credit ? ` ${renderAssetField(asset, "credit")}` : "";
	const iconText =
		renderCreditWord(readWord, "credits.iconsUse") +
		" " +
		(iconNotice ? "" : contract) +
		iconSource +
		iconLicence +
		" " +
		(iconNotice ? "" : terms) +
		(icon ? renderAssetCredit(icon) : "");
	const icons = iconNotice
		? iconNotice.render(iconText, [contract, terms])
		: renderCreditParagraph(iconText, "icons");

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
			nameKey,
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
