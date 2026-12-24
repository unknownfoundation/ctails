// Prepare the AWS source and licence credits separately from the About composition.
import { PRODUCT_ID } from "../../consts/register-vocabulary.mjs";
import { renderBundledCredits } from "../../../shared/windows/credits.mjs";
import { renderNamedSource, renderOutwardLink } from "./entry-sources.mjs";
import {
	readRawWord,
	renderLabelledWord,
	renderWord,
} from "../content/locales.mjs";
import { aboutRecord } from "../content/read-register.mjs";

const iconNoticeMarkupPattern = /<p data-notice="icons">([\s\S]*?)<\/p>/;

const product = PRODUCT_ID;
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
	const { aws } = aboutRecord;
	const awsCredits = new Map([
		[aws.architecture_icons, "credits.architectureIcons"],
		[aws.site_terms, "attribution.siteTerms"],
	]);
	const assetSources = [];
	const renderAssetLink = (address, markedTitle) => {
		const label = awsCredits.get(address);
		if (!label) return renderOutwardLink(address, markedTitle);
		assetSources.push(renderAwsReference(address, label));
		return "";
	};
	const assets = renderBundledCredits({
		product,
		...aboutRecord,
		readWord: readRawWord,
		outLink: renderAssetLink,
	}).replace(iconNoticeMarkupPattern, (_match, text) =>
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
