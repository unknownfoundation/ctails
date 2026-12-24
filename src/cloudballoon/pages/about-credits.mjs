// Credit facts and licence words are prepared for the About sheet.
import { NEW_TAB_ATTRIBUTES } from "../../shared/markup/link-target.mjs";
import { formatHtmlText } from "../../shared/markup/escape.mjs";
import { renderLabelledWord, formatWord, aboutWords } from "./locales.mjs";
import { aboutRecord } from "./read-catalogue.mjs";
import { renderMakerLink } from "../../shared/windows/render-maker-link.mjs";
import {
	renderAwsDocumentation,
	renderAwsLicences,
	renderBundledCredits,
} from "../../shared/windows/credits.mjs";
import { renderAboutBody } from "../../shared/windows/render-about-body.mjs";
import { renderNamedSourceLink } from "../../shared/sources/source-links.mjs";

function renderOutsideLink(address, title) {
	if (/(^|\.)aws\.amazon\.com$/.test(new URL(address).hostname)) {
		const [, label] = title.match(/data-label="([^"]+)"/);
		return renderNamedSourceLink({
			source: { address, label, name: formatWord(label) },
			word: formatWord,
			escape: formatHtmlText,
		});
	}
	return `<a href="${formatHtmlText(address)}"${NEW_TAB_ATTRIBUTES}>${title} ${renderLabelledWord("common.newTab", {}, "span", ' class="visually-hidden"')}</a>`;
}

const attribution = {
	product: "cloudballoon",
	...aboutRecord,
	readWord: formatWord,
	licenceWordKey: "attribution.documentationLicence",
	outLink: renderOutsideLink,
};
const renderCreditRow = (term, content) =>
	`${renderLabelledWord(term, {}, "dt")}<dd>${content}</dd>`;
function renderCredits() {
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
}

export function renderQuizAboutBody() {
	return renderAboutBody({
		id: "d-about",
		about: aboutWords,
		product: "cloudballoon",
		label: renderLabelledWord,
		facts: renderAwsDocumentation(attribution).replace(
			"<p>",
			'<p class="source-links">',
		),
		privacy: renderLabelledWord("about.parts.privacy.cloudballoon", {}, "p"),
		credits: renderCredits(),
		maker: renderMakerLink(
			aboutWords.foot.makerAddress,
			renderLabelledWord,
			renderOutsideLink,
		),
	});
}
