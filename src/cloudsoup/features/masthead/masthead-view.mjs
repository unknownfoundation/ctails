// The masthead, large on an area's page, where it is the page's h1, with Cloud Soup's own gesture (the name alone on
// the page's yellow plate); the same drawing on a card's page, there a link to the card's area and not the h1. The
// page's script sets it at the head of the side column (a desktop) or of the page (a phone). A hidden thing: a press on
// an area's masthead's bowl, and the first short names of the area's services rise out of the soup and sink back.
import { formatHtmlText } from "../../../shared/markup/escape.mjs";
import { renderLabelledWord } from "../../pages/locales.mjs";
import {
	LOGO_PATH,
	buildRelativeAddress,
	buildAreaPagePath,
} from "../../pages/paths.mjs";

const LOGO_SIZE = 72;

const renderMastheadLogo = (pagePath, isAnimated = false) =>
	`<img class="masthead-logo"${isAnimated ? " data-animated-press" : ""} src="${formatHtmlText(buildRelativeAddress(pagePath, LOGO_PATH))}" alt="" width="${LOGO_SIZE}" height="${LOGO_SIZE}">`;
const renderMastheadName = () =>
	`<span class="masthead-name">${renderLabelledWord("masthead.cloud", { attrs: ' class="masthead-cloud"' })} ${renderLabelledWord("bar.products.cloudsoup", { attrs: ' class="masthead-wordmark"' })}</span>`;

// an area's page: the h1, the bowl raising `bowlNames` (none raises nothing)
const renderAreaMasthead = (pagePath, bowlNames) =>
	`<div class="mast" id="mast"><header class="masthead-block masthead-large mh-home" data-bowl-names="${formatHtmlText(bowlNames.join(" "))}"><h1 class="masthead-content">${renderMastheadLogo(pagePath, true)}${renderMastheadName()}</h1></header></div>`;

// a card's page: a link to its area's page
const renderCardMasthead = (pagePath, area) =>
	`<div class="mast" id="mast"><div class="masthead-block masthead-large masthead-card"><a class="masthead-content" href="${formatHtmlText(buildRelativeAddress(pagePath, buildAreaPagePath(area.id)))}">${renderMastheadLogo(pagePath)}${renderMastheadName()}</a></div></div>`;

export { renderAreaMasthead, renderCardMasthead };
