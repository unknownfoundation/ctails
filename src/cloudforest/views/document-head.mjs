// A page's <head>: its title, description, the icon, the faces and the one stylesheet; the game's page also runs the
// one early line (the styles for a page with its script) and loads its sound and its script.
import { SCRIPT_FILE, STYLESHEET_FILE } from "../pages/paths.mjs";
import { T } from "../pages/locales.mjs";
import { CROSS_PRODUCT_ADDRESS, LOGO } from "../pages/paths.mjs";
import { CONFIG } from "../pages/page-settings.mjs";
import { TABLE_DIMENSIONS_STYLE } from "../pages/table-dimensions.mjs";
import { EARLY, SCREEN_CLASS_SCRIPT } from "../early-opening.mjs";

function renderDocumentHead({ title, description, isGamePage }) {
	return `<!DOCTYPE html>
<html style="${TABLE_DIMENSIONS_STYLE}" lang="en" class="no-js" data-product="cloudforest">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${T("site.tabTitle", { title, site: T("site.name") })}</title>
<meta name="description" content="${description}">
<meta name="color-scheme" content="dark">
<link rel="icon" href="${LOGO}">
<script>${SCREEN_CLASS_SCRIPT}</script>
${isGamePage ? `<script>${EARLY}</script>\n` : ""}<link rel="stylesheet" href="${CROSS_PRODUCT_ADDRESS}fonts/fonts.css">
<link rel="stylesheet" href="${STYLESHEET_FILE}">
<link rel="stylesheet" href="components.css">
${isGamePage ? "" : '<link rel="stylesheet" href="table.css">\n'}<link rel="stylesheet" href="screens.css">
${isGamePage ? `<script id="table-style-end" src="sound.js" defer></script>\n<script src="${SCRIPT_FILE}" defer></script>\n` : ""}</head>
`;
}

const renderTableDocumentHead = () =>
	renderDocumentHead({
		title: T("site.title", { game: T("game." + CONFIG.firstGame) }),
		description: T("site.description"),
		isGamePage: true,
	});
const renderRulesDocumentHead = (game) =>
	renderDocumentHead({
		title: T("deck.title", { game: T("game." + game) }),
		description: T("site.rulesDescription"),
	});

export { renderDocumentHead, renderTableDocumentHead, renderRulesDocumentHead };
