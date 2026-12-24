// "About this page": the family's six parts in Forest's dress, with Forest's own line of what it is and its credits.
// The text stands in the page: without a script it is read in place; with one it is a dialog in the middle of the
// window.
import { ABOUT, siteWord, T } from "../../pages/locales.mjs";
import { renderMakerLink } from "../../../shared/windows/render-maker-link.mjs";
import {
	renderAwsDocumentation,
	renderAwsLicences,
	renderBundledCredits,
} from "../../../shared/windows/credits.mjs";
import { aboutCredits } from "../../pages/content.mjs";
import { formatHtmlText } from "../../../shared/markup/escape.mjs";
import { use } from "../../pages/drawings.mjs";
import { renderReadingSheet } from "../../../shared/windows/sheet.mjs";
import { renderNamedSourceLink } from "../../../shared/sources/source-links.mjs";
import { NEW_TAB_ATTRIBUTES } from "./face.mjs";
import { renderAboutBody } from "../../../shared/windows/render-about-body.mjs";

const PRODUCT = "cloudforest";
const CREDITS_SOURCE = "https://game-icons.net/";
const CREDITS_LICENCE = "https://creativecommons.org/licenses/by/3.0/";

const wordSpan = (key) => `<span data-label="${key}">${T(key)}</span>`;
const outLink = (address, name) =>
	`<a href="${formatHtmlText(address)}"${NEW_TAB_ATTRIBUTES}>${name}${use("mk-out", "out")} <span class="visually-hidden" data-label="common.newTab">${T("common.newTab")}</span></a>`;
const awsLink = (address, label, key) => {
	return key &&
		/(?:^|\.)amazon\.com$|(?:^|\.)amazonaws\.com$/.test(
			new URL(address).hostname,
		)
		? renderNamedSourceLink({
				source: { address, label: key, name: siteWord(key) },
				word: siteWord,
				escape: formatHtmlText,
			})
		: outLink(address, label);
};
const p = (key) => `    <p data-label="${key}">${T(key)}</p>`;
const credit = (term, line, rest, source = "") =>
	`      <dt data-label="about.credits.${term}">${T("about.credits." + term)}</dt><dd>${source}<span data-label="about.credits.${line}">${T("about.credits." + line)}</span>${rest}</dd>`;

export default function renderAbout() {
	const attribution = {
		product: PRODUCT,
		...aboutCredits,
		readWord: siteWord,
		outLink: awsLink,
	};
	return renderReadingSheet({
		id: "about",
		heading: wordSpan("about.project"),
		close: wordSpan("common.close"),
		initiallyOpen: true,
		body: renderAboutBody({
			about: ABOUT,
			product: PRODUCT,
			label: wordSpan,
			facts: renderAwsDocumentation(attribution),
			privacy: p("about.parts.privacy.cloudforest"),
			credits:
				renderAwsLicences(attribution) +
				renderBundledCredits(attribution) +
				`
      <dl class="credits-list">
        ${credit("cardIcons", "cardIconsBy", " " + outLink(CREDITS_LICENCE, wordSpan("about.credits.cardIconsLicence")), outLink(CREDITS_SOURCE, wordSpan("about.credits.cardIconsSource")) + " ")}
        ${credit("marks", "marksBy", " " + wordSpan("credits.ownLicence"))}
      </dl>`,
			maker: renderMakerLink(ABOUT.foot.makerAddress, wordSpan, outLink),
		}),
	});
}
