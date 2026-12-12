// The masthead, large on an area's page, where it is the page's h1, with Cloud Soup's own gesture (the name alone on
// the page's yellow plate); the same drawing on a card's page, there a link to the card's area and not the h1. The
// page's script sets it at the head of the side column (a desktop) or of the page (a phone). A hidden thing: a press on
// an area's masthead's bowl, and the first short names of the area's services rise out of the soup and sink back.
import { escapeHtmlValue } from "../../pages/field-markup.mjs";
import { renderLabelledWord } from "../../pages/locales.mjs";
import {
	LOGO_PATH,
	buildRelativeAddress,
	buildAreaPagePath,
} from "../../pages/paths.mjs";

const LOGO_SIZE = 72;

const renderMastheadLogo = (pagePath, isAnimated = false) =>
	`<img class="mh-logo"${isAnimated ? " data-animated-press" : ""} src="${escapeHtmlValue(buildRelativeAddress(pagePath, LOGO_PATH))}" alt="" width="${LOGO_SIZE}" height="${LOGO_SIZE}">`;
const renderMastheadName = () =>
	`<span class="mh-name">${renderLabelledWord("masthead.cloud", { attrs: ' class="mh-cloud"' })} ${renderLabelledWord("bar.products.cloudsoup", { attrs: ' class="mh-word"' })}</span>`;

// an area's page: the h1, the bowl raising `bowlNames` (none raises nothing)
const renderAreaMasthead = (pagePath, bowlNames) =>
	`<div class="mast" id="mast"><header class="mh mh-large mh-home" data-bowl-names="${escapeHtmlValue(bowlNames.join(" "))}"><h1 class="mh-in">${renderMastheadLogo(pagePath, true)}${renderMastheadName()}</h1></header></div>`;

// a card's page: a link to its area's page
const renderCardMasthead = (pagePath, area) =>
	`<div class="mast" id="mast"><div class="mh mh-large masthead-card"><a class="mh-in" href="${escapeHtmlValue(buildRelativeAddress(pagePath, buildAreaPagePath(area.id)))}">${renderMastheadLogo(pagePath)}${renderMastheadName()}</a></div></div>`;

export { renderAreaMasthead, renderCardMasthead };
