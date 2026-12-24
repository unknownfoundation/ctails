// Credit facts and licence words are prepared for the About sheet.

import { ABOUT_DIALOG_ID } from "../../features/quiz/quiz.mjs";
import { PRODUCT_ID } from "../../consts/quiz-vocabulary.mjs";
import { NEW_TAB_ATTRIBUTES } from "../../../shared/markup/link-target.mjs";
import { formatHtmlText } from "../../../shared/markup/escape.mjs";
import {
	aboutWords,
	formatWord,
	renderLabelledWord,
} from "../content/locales.mjs";
import { bundledAssetCredits } from "../content/read-catalogue.mjs";
import { aboutRecord } from "../content/read-quiz-data.mjs";
import { renderMakerLink } from "../../../shared/windows/render-maker-link.mjs";
import {
	renderAwsDocumentation,
	renderAwsLicences,
	renderBundledCredits,
} from "../../../shared/windows/credits.mjs";
import { renderAboutBody } from "../../../shared/windows/render-about-body.mjs";
import { renderNamedSourceLink } from "../../../shared/sources/source-links.mjs";
import {
	isAwsHost,
	resolveSourcePageAddress,
} from "../../../shared/sources/source-addresses.mjs";

const renderOutsideLink = (address, title, label) => {
	if (label && isAwsHost(new URL(address).hostname)) {
		return renderNamedSourceLink({
			address: resolveSourcePageAddress(address),
			source: { address, label, name: formatWord(label) },
			word: formatWord,
			escape: formatHtmlText,
		});
	}
	return `<a href="${formatHtmlText(address)}"${NEW_TAB_ATTRIBUTES}>${title} ${renderLabelledWord("common.newTab", {}, { tag: "span", attributes: ' class="visually-hidden"' })}</a>`;
};

const attribution = {
	product: PRODUCT_ID,
	...aboutRecord,
	credits: bundledAssetCredits,
	readWord: formatWord,
	licenceWordKey: "attribution.documentationLicence",
	outLink: renderOutsideLink,
};

const renderCreditRow = (term, content) =>
	`${renderLabelledWord(term, {}, { tag: "dt" })}<dd>${content}</dd>`;

const renderCredits = () => {
	return (
		renderAwsLicences(attribution) +
		renderBundledCredits(attribution) +
		`<ul class="credits"><li class="credit"><h4>${renderLabelledWord("credits.own")}</h4><dl>${[
			renderCreditRow("credits.what", renderLabelledWord("credits.ownWhat")),
			renderCreditRow("credits.credit", renderLabelledWord("common.maker")),
			renderCreditRow(
				"credits.licence",
				renderLabelledWord("credits.ownLicence"),
			),
		].join("")}</dl></li></ul>`
	);
};

export const renderQuizAboutBody = () => {
	return renderAboutBody({
		id: ABOUT_DIALOG_ID,
		about: aboutWords,
		product: PRODUCT_ID,
		label: renderLabelledWord,
		facts: renderAwsDocumentation(attribution).replace(
			"<p>",
			'<p class="source-links">',
		),
		privacy: renderLabelledWord(
			"about.parts.privacy.cloudballoon",
			{},
			{ tag: "p" },
		),
		credits: renderCredits(),
		maker: renderMakerLink(
			aboutWords.foot.makerAddress,
			renderLabelledWord,
			renderOutsideLink,
		),
	});
};
