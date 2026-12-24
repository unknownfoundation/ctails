// Render the shared head, keeping the game's early opening ahead of its styles and deferred scripts.
import { STYLE_END_ID } from "../../consts/page-markup.mjs";
import {
	COMPONENT_STYLE_FILE,
	SCREEN_STYLE_FILE,
	SOUND_FILE,
} from "../config.mjs";
import {
	DEFERRED_BOARD_FILE,
	TABLE_STYLE_FILE,
} from "../../consts/resource-addresses.mjs";
import { SCRIPT_FILE, STYLESHEET_FILE } from "../paths.mjs";
import { renderWord } from "../content/locales.mjs";
import { LOGO } from "../paths.mjs";
import { FAMILY_ADDRESS } from "../../../shared/build/places.mjs";
import { config, screenClasses } from "../content/page-settings.mjs";
import { tableDimensionsStyle } from "./table-dimensions.mjs";
import { renderEarlyOpeningScript } from "./early-opening.mjs";
import { renderScreenClassScript } from "../../features/layout/layout.mjs";

function renderDocumentHead({ title, description, isGamePage }) {
	return `<!DOCTYPE html>
<html style="${tableDimensionsStyle}" lang="en" class="script-not-ready" data-product="cloudforest"${isGamePage ? ` data-board-views="${DEFERRED_BOARD_FILE}" data-part-list=""` : ""}>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${renderWord("site.tabTitle", { title, site: renderWord("site.name") })}</title>
<meta name="description" content="${description}">
<meta name="color-scheme" content="dark">
<link rel="icon" href="${LOGO}">
<script>${renderScreenClassScript(screenClasses)}</script>
${isGamePage ? `<script>${renderEarlyOpeningScript()}</script>\n` : ""}<link rel="stylesheet" href="${FAMILY_ADDRESS}fonts/fonts.css">
<link rel="stylesheet" href="${STYLESHEET_FILE}">
<link rel="stylesheet" href="${COMPONENT_STYLE_FILE}">
${isGamePage ? "" : `<link rel="stylesheet" href="${TABLE_STYLE_FILE}">\n`}<link rel="stylesheet" href="${SCREEN_STYLE_FILE}">
${isGamePage ? `<script id="${STYLE_END_ID}" src="${SOUND_FILE}" defer></script>\n<script src="${SCRIPT_FILE}" defer></script>\n` : ""}</head>
`;
}

const renderTableDocumentHead = () =>
	renderDocumentHead({
		title: renderWord("site.title", {
			game: renderWord(`game.${config.firstGame}`),
		}),
		description: renderWord("site.description"),
		isGamePage: true,
	});
const renderRulesDocumentHead = (game) =>
	renderDocumentHead({
		title: renderWord("deck.title", { game: renderWord(`game.${game}`) }),
		description: renderWord("site.rulesDescription"),
	});

export { renderDocumentHead, renderTableDocumentHead, renderRulesDocumentHead };
