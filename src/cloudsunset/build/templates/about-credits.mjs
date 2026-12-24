// Prepare the AWS source and licence credits separately from the About composition.
import { PRODUCT_ID } from "../../consts/register-vocabulary.mjs";
import { renderBundledCredits } from "../../../shared/windows/credits.mjs";
import { renderNamedSource, renderOutwardLink } from "./entry-sources.mjs";
import { resolveSourcePageAddress } from "../../../shared/sources/source-addresses.mjs";
import {
	readRawWord,
	renderLabelledWord,
	renderWord,
} from "../content/locales.mjs";
import { aboutRecord, bundledAssetCredits } from "../content/read-register.mjs";

const product = PRODUCT_ID;

const renderCreditNotice = (kind, inner) =>
	`<p data-notice="${kind}">${inner}</p>`;

const renderSourceNotice = (kind, text, links) =>
	`<div data-notice="${kind}"><p>${text}</p><div class="source-links">${links}</div></div>`;

const renderLinkedCredit = (key, link) =>
	renderWord("credits.withLink", undefined, {
		credit: renderLabelledWord(key),
		link,
	});

export const renderAwsReference = (address, label) =>
	renderNamedSource({
		address: resolveSourcePageAddress(address),
		label,
		name: readRawWord(label),
	});

export const renderAboutCredits = () => {
	const { aws } = aboutRecord;
	const assets = renderBundledCredits({
		product,
		...aboutRecord,
		credits: bundledAssetCredits,
		readWord: readRawWord,
		outLink: renderOutwardLink,
		iconNotice: {
			sourceLink: (address, _markedTitle, label) =>
				renderAwsReference(address, label),
			render: (text, links) =>
				renderSourceNotice("icons", text, links.join(" ")),
		},
	});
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
};
