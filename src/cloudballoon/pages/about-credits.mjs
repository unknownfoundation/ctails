// Credit facts and licence words are prepared for the About sheet.
import { NEW_TAB_ATTRIBUTES } from "../../shared/markup/link-target.mjs";
import { formatHtmlText } from "../../shared/markup/escape.mjs";
import { L, say, ABOUT } from "./locales.mjs";
import { ABOUT_RECORD } from "./read-catalogue.mjs";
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
			source: { address, label, name: say(label) },
			word: say,
			escape: formatHtmlText,
		});
	}
	return `<a href="${formatHtmlText(address)}"${NEW_TAB_ATTRIBUTES}>${title} ${L("common.newTab", {}, "span", ' class="visually-hidden"')}</a>`;
}

const attribution = {
	product: "cloudballoon",
	...ABOUT_RECORD,
	readWord: say,
	licenceWordKey: "attribution.documentationLicence",
	outLink: renderOutsideLink,
};
const renderCreditRow = (term, content) =>
	`${L(term, {}, "dt")}<dd>${content}</dd>`;
function renderCredits() {
	return (
		renderAwsLicences(attribution) +
		renderBundledCredits(attribution) +
		`<ul class="credits"><li class="credit"><h4>${L("credits.own")}</h4><dl>${[
			renderCreditRow("credits.what", L("credits.ownWhat")),
			renderCreditRow("credits.credit", L("common.maker")),
			renderCreditRow("credits.licence", L("credits.ownLicence")),
		].join("")}</dl></li></ul>`
	);
}

export function prepareAboutBody() {
	return renderAboutBody({
		id: "d-about",
		about: ABOUT,
		product: "cloudballoon",
		label: L,
		facts: renderAwsDocumentation(attribution).replace(
			"<p>",
			'<p class="source-links">',
		),
		privacy: L("about.parts.privacy.cloudballoon", {}, "p"),
		credits: renderCredits(),
		maker: renderMakerLink(ABOUT.foot.makerAddress, L, renderOutsideLink),
	});
}
