// "About this page": the family's six parts in Forest's dress, with Forest's own line of what it is and its credits.
// The text stands in the page: without a script it is read in place; with one it is a dialog in the middle of the
// window.
import { ABOUT_SHEET_ID } from "../../../shared/consts/window-state.mjs";
import { buildBundledAssetCredits } from "../../../shared/windows/bundled-credits.mjs";

import { formatHtmlText } from "../../../shared/markup/escape.mjs";
import { NEW_TAB_ATTRIBUTES } from "../../../shared/markup/link-target.mjs";
import {
	resolveSourcePageAddress,
	isAwsHost,
} from "../../../shared/sources/source-addresses.mjs";
import { renderNamedSourceLink } from "../../../shared/sources/source-links.mjs";
import {
	renderAwsDocumentation,
	renderAwsLicences,
	renderBundledCredits,
} from "../../../shared/windows/credits.mjs";
import { renderAboutBody } from "../../../shared/windows/render-about-body.mjs";
import { renderMakerLink } from "../../../shared/windows/render-maker-link.mjs";
import { renderReadingSheet } from "../../../shared/windows/sheet.mjs";

const PRODUCT = "cloudforest";

const CREDITS_SOURCE = "https://game-icons.net/";

const CREDITS_LICENCE = "https://creativecommons.org/licenses/by/3.0/";

const buildAboutParts = ({ aboutCredits, readSiteWord, renderWord, use }) => {
	const renderWordSpan = (key) =>
		`<span data-label="${key}">${renderWord(key)}</span>`;
	const renderOutsideLink = (address, name) =>
		`<a href="${formatHtmlText(address)}"${NEW_TAB_ATTRIBUTES}>${name}${use("mark-out", "out")} <span class="visually-hidden" data-label="common.newTab">${renderWord("common.newTab")}</span></a>`;
	const renderAwsLink = (address, label, key) =>
		key && isAwsHost(new URL(address).hostname)
			? renderNamedSourceLink({
					address: resolveSourcePageAddress(address),
					source: { address, label: key, name: readSiteWord(key) },
					word: readSiteWord,
					escape: formatHtmlText,
				})
			: renderOutsideLink(address, label);
	const renderCredit = ({ term, line, rest, source = "" }) =>
		`      <dt data-label="about.credits.${term}">${renderWord(`about.credits.${term}`)}</dt><dd>${source}<span data-label="about.credits.${line}">${renderWord(`about.credits.${line}`)}</span>${rest}</dd>`;
	const attribution = {
		product: PRODUCT,
		...aboutCredits,
		readWord: readSiteWord,
		outLink: renderAwsLink,
	};
	const renderCredits = () =>
		renderAwsLicences(attribution) +
		renderBundledCredits({
			...attribution,
			credits: buildBundledAssetCredits(aboutCredits.assets, aboutCredits.aws),
		}) +
		`
      <dl class="credits-list">
        ${renderCredit({ term: "cardIcons", line: "cardIconsBy", rest: ` ${renderOutsideLink(CREDITS_LICENCE, renderWordSpan("about.credits.cardIconsLicence"))}`, source: `${renderOutsideLink(CREDITS_SOURCE, renderWordSpan("about.credits.cardIconsSource"))} ` })}
        ${renderCredit({ term: "marks", line: "marksBy", rest: ` ${renderWordSpan("credits.ownLicence")}` })}
      </dl>`;

	return { renderWordSpan, renderOutsideLink, attribution, renderCredits };
};

// A page without the About sheet carries the family notices as plain text: unofficial status, text licence, marks, code
// licence and icons.
export const renderAboutNotices = ({
	aboutWords,
	aboutCredits,
	readSiteWord,
	renderWord,
	use,
}) => {
	const { renderWordSpan, renderCredits } = buildAboutParts({
		aboutCredits,
		readSiteWord,
		renderWord,
		use,
	});
	return renderAboutBody({
		id: "rules",
		about: aboutWords,
		product: PRODUCT,
		label: renderWordSpan,
		credits: renderCredits(),
		plainNotices: true,
	});
};

export const renderAbout = ({
	aboutWords,
	aboutCredits,
	readSiteWord,
	renderWord,
	use,
}) => {
	const { renderWordSpan, renderOutsideLink, attribution, renderCredits } =
		buildAboutParts({ aboutCredits, readSiteWord, renderWord, use });
	const renderParagraph = (key) =>
		`    <p data-label="${key}">${renderWord(key)}</p>`;
	return renderReadingSheet({
		id: ABOUT_SHEET_ID,
		heading: renderWordSpan("about.project"),
		close: renderWordSpan("common.close"),
		initiallyOpen: true,
		body: renderAboutBody({
			about: aboutWords,
			product: PRODUCT,
			label: renderWordSpan,
			facts: renderAwsDocumentation(attribution),
			privacy: renderParagraph("about.parts.privacy.cloudforest"),
			credits: renderCredits(),
			maker: renderMakerLink(
				aboutWords.foot.makerAddress,
				renderWordSpan,
				renderOutsideLink,
			),
		}),
	});
};
