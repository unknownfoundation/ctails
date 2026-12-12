// Prepare the AWS source and licence credits separately from the About composition.
import { renderBundledCredits } from "../../shared/views/windows/credits.mjs";
import { SITE_CONFIG } from "./page-settings.mjs";
import { ABOUT_RECORD } from "./read-register.mjs";
import {
	renderNamedSource,
	renderOutwardLink,
} from "../features/register/views/entry-sources.mjs";
import { renderLabelledWord, readRawWord, renderWord } from "./locales.mjs";

const PRODUCT = SITE_CONFIG.productId;
export const renderAwsReference = (address, label) =>
	renderNamedSource({ address, label, name: readRawWord(label) });
const renderCreditNotice = (kind, inner) =>
	`<p data-notice="${kind}">${inner}</p>`;
const renderSourceNotice = (kind, text, links) =>
	`<div data-notice="${kind}"><p>${text}</p><div class="source-links">${links}</div></div>`;
const renderLinkedCredit = (key, link) =>
	renderWord("credits.withLink", undefined, {
		credit: renderLabelledWord(key),
		link,
	});

export function renderAboutCredits() {
	const { aws } = ABOUT_RECORD;
	const awsCredits = new Map([
		[aws.architecture_icons, "credits.architectureIcons"],
		[aws.site_terms, "attribution.siteTerms"],
	]);
	const assetSources = [];
	const assetLink = (address, markedTitle) => {
		const label = awsCredits.get(address);
		if (!label) return renderOutwardLink(address, markedTitle);
		assetSources.push(renderAwsReference(address, label));
		return "";
	};
	const assets = renderBundledCredits({
		product: PRODUCT,
		...ABOUT_RECORD,
		word: renderLabelledWord,
		outLink: assetLink,
	}).replace(/<p data-notice="icons">([^]*?)<\/p>/, (_, text) =>
		renderSourceNotice("icons", text, assetSources.join(" ")),
	);
	return (
		renderCreditNotice(
			"text-licence",
			renderLinkedCredit(
				"credits.documentationLicence",
				renderOutwardLink(
					aws.documentation_licence,
					renderLabelledWord("credits.ownLicence"),
				),
			),
		) +
		renderSourceNotice(
			"marks",
			renderLabelledWord("credits.awsMarks"),
			renderAwsReference(
				aws.trademark_guidelines,
				"credits.trademarkGuidelines",
			),
		) +
		renderCreditNotice(
			"code-licence",
			renderLabelledWord("credits.codeLicence"),
		) +
		assets +
		renderLabelledWord("credits.marks", { tag: "p" })
	);
}
