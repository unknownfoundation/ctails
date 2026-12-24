// "About this page": the family's six parts in Forest's dress, with Forest's own line of what it is and its credits.
// The text stands in the page: without a script it is read in place; with one it is a dialog in the middle of the
// window.
import { renderMakerLink } from "../../../shared/windows/render-maker-link.mjs";
import {
	renderAwsDocumentation,
	renderAwsLicences,
	renderBundledCredits,
} from "../../../shared/windows/credits.mjs";
import { formatHtmlText } from "../../../shared/markup/escape.mjs";
import { renderReadingSheet } from "../../../shared/windows/sheet.mjs";
import { renderNamedSourceLink } from "../../../shared/sources/source-links.mjs";
import { NEW_TAB_ATTRIBUTES } from "../../../shared/markup/link-target.mjs";
import { renderAboutBody } from "../../../shared/windows/render-about-body.mjs";

const PRODUCT = "cloudforest";
const CREDITS_SOURCE = "https://game-icons.net/";
const CREDITS_LICENCE = "https://creativecommons.org/licenses/by/3.0/";

export function renderAbout({
	aboutWords,
	aboutCredits,
	readSiteWord,
	renderWord,
	use,
}) {
	const renderWordSpan = (key) =>
		`<span data-label="${key}">${renderWord(key)}</span>`;
	const renderOutsideLink = (address, name) =>
		`<a href="${formatHtmlText(address)}"${NEW_TAB_ATTRIBUTES}>${name}${use("mark-out", "out")} <span class="visually-hidden" data-label="common.newTab">${renderWord("common.newTab")}</span></a>`;
	const renderAwsLink = (address, label, key) =>
		key &&
		/(?:^|\.)amazon\.com$|(?:^|\.)amazonaws\.com$/.test(
			new URL(address).hostname,
		)
			? renderNamedSourceLink({
					source: { address, label: key, name: readSiteWord(key) },
					word: readSiteWord,
					escape: formatHtmlText,
				})
			: renderOutsideLink(address, label);
	const renderParagraph = (key) =>
		`    <p data-label="${key}">${renderWord(key)}</p>`;
	const renderCredit = (term, line, rest, source = "") =>
		`      <dt data-label="about.credits.${term}">${renderWord("about.credits." + term)}</dt><dd>${source}<span data-label="about.credits.${line}">${renderWord("about.credits." + line)}</span>${rest}</dd>`;
	const attribution = {
		product: PRODUCT,
		...aboutCredits,
		readWord: readSiteWord,
		outLink: renderAwsLink,
	};
	return renderReadingSheet({
		id: "about",
		heading: renderWordSpan("about.project"),
		close: renderWordSpan("common.close"),
		initiallyOpen: true,
		body: renderAboutBody({
			about: aboutWords,
			product: PRODUCT,
			label: renderWordSpan,
			facts: renderAwsDocumentation(attribution),
			privacy: renderParagraph("about.parts.privacy.cloudforest"),
			credits:
				renderAwsLicences(attribution) +
				renderBundledCredits(attribution) +
				`
      <dl class="credits-list">
        ${renderCredit("cardIcons", "cardIconsBy", " " + renderOutsideLink(CREDITS_LICENCE, renderWordSpan("about.credits.cardIconsLicence")), renderOutsideLink(CREDITS_SOURCE, renderWordSpan("about.credits.cardIconsSource")) + " ")}
        ${renderCredit("marks", "marksBy", " " + renderWordSpan("credits.ownLicence"))}
      </dl>`,
			maker: renderMakerLink(
				aboutWords.foot.makerAddress,
				renderWordSpan,
				renderOutsideLink,
			),
		}),
	});
}
