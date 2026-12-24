// The area's masthead is its heading; on a card the masthead links to the area's page.
import { MAST_ID } from "../../consts/page-selectors.mjs";
import { formatHtmlText } from "../../../shared/markup/escape.mjs";

export function buildMastheadView({
	renderLabelledWord,
	logoPath,
	buildRelativeAddress,
	buildAreaPagePath,
}) {
	const LOGO_SIZE = 72;

	const renderMastheadLogo = (pagePath, isAnimated = false) =>
		`<img class="masthead-logo"${isAnimated ? " data-animated-press" : ""} src="${formatHtmlText(buildRelativeAddress(pagePath, logoPath))}" alt="" width="${LOGO_SIZE}" height="${LOGO_SIZE}">`;
	const renderMastheadName = () =>
		`<span class="masthead-name">${renderLabelledWord("masthead.cloud", { attrs: ' class="masthead-cloud"' })} ${renderLabelledWord("bar.products.cloudsoup", { attrs: ' class="masthead-wordmark"' })}</span>`;

	// an area's page: the h1, the bowl raising `bowlNames` (none raises nothing)
	const renderAreaMasthead = (pagePath, bowlNames) =>
		`<div class="mast" id="${MAST_ID}"><header class="masthead-block masthead-large masthead-home" data-bowl-names="${formatHtmlText(bowlNames.join(" "))}"><h1 class="masthead-content">${renderMastheadLogo(pagePath, true)}${renderMastheadName()}</h1></header></div>`;

	// a card's page: a link to its area's page
	const renderCardMasthead = (pagePath, area) =>
		`<div class="mast" id="${MAST_ID}"><div class="masthead-block masthead-large masthead-card"><a class="masthead-content" href="${formatHtmlText(buildRelativeAddress(pagePath, buildAreaPagePath(area.id)))}">${renderMastheadLogo(pagePath)}${renderMastheadName()}</a></div></div>`;

	return { renderAreaMasthead, renderCardMasthead };
}
