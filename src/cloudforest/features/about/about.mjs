// "About this page": the family's six parts in Forest's dress, with Forest's own line of what it is and its credits.
// The text stands in the page: without a script it is read in place; with one it is a dialog in the middle of the
// window.
import { used, ABOUT, T } from "../../pages/locales.mjs";
import { renderMakerLink } from "../../../shared/views/windows/maker-link.mjs";
import {
	renderAwsDocumentation,
	renderAwsLicences,
	renderBundledCredits,
} from "../../../shared/views/windows/credits.mjs";
import { aboutCredits } from "../../pages/content.mjs";
import { E } from "../../../shared/lib/escape.mjs";
import { use } from "../../pages/drawings.mjs";
import { renderReadingSheet } from "../../../shared/views/windows/sheet.mjs";
import { renderNamedSourceLink } from "../../../shared/views/sources/source-links.mjs";
import { NEW_TAB_ATTRIBUTES } from "./face.mjs";
import { renderAboutBody } from "../../../shared/views/windows/about.mjs";

const PRODUCT = "cloudforest";
const CREDITS_SOURCE = "https://game-icons.net/";
const CREDITS_LICENCE = "https://creativecommons.org/licenses/by/3.0/";

const wordSpan = (key) => `<span data-label="${key}">${T(key)}</span>`;
const outLink = (address, name) =>
	`<a href="${E(address)}"${NEW_TAB_ATTRIBUTES}>${name}${use("mk-out", "out")} <span class="vh" data-label="common.newTab">${T("common.newTab")}</span></a>`;
const awsLink = (address, label, key) => {
	return key &&
		/(?:^|\.)amazon\.com$|(?:^|\.)amazonaws\.com$/.test(
			new URL(address).hostname,
		)
		? renderNamedSourceLink({
				source: { address, label: key, name: T(key) },
				word: T,
				escape: E,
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
		word: wordSpan,
		outLink: awsLink,
	};
	return renderReadingSheet({
		id: "about",
		heading: wordSpan("about.project"),
		close: wordSpan("common.close"),
		initiallyOpen: true,
		body: renderAboutBody({
			used,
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
