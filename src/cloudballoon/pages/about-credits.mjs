// Credit facts and licence words are prepared for the About sheet.
import { escapeHtml as E } from "../../shared/lib/escape.mjs";
import { used, L, say, ABOUT } from "./locales.mjs";
import { ABOUT_RECORD } from "./read-catalogue.mjs";
import { renderMakerLink } from "../../shared/views/windows/maker-link.mjs";
import {
	renderAwsDocumentation,
	renderAwsLicences,
	renderBundledCredits,
} from "../../shared/views/windows/credits.mjs";
import { renderAboutBody } from "../../shared/views/windows/about.mjs";
import { renderNamedSourceLink } from "../../shared/views/sources/source-links.mjs";

function renderOutsideLink(address, title) {
	if (/(^|\.)aws\.amazon\.com$/.test(new URL(address).hostname)) {
		const [, label] = title.match(/data-label="([^"]+)"/);
		return renderNamedSourceLink({
			source: { address, label, name: say(label) },
			word: say,
			escape: E,
		});
	}
	return `<a href="${E(address)}" target="_blank" rel="noopener">${title} ${L("common.newTab", {}, "span", ' class="vh"')}</a>`;
}

const attribution = {
	product: "cloudballoon",
	...ABOUT_RECORD,
	word: (key) =>
		L(key === "credits.textLicence" ? "attribution.documentationLicence" : key),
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
		used,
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
