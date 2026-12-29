// Render the shared head, keeping the game's early opening ahead of its styles and deferred scripts.

import { PRODUCT_ID, LOGO, SCRIPT_FILE, STYLESHEET_FILE } from "../paths.mjs";
import {
	FAMILY_FONTS_PATH,
	FAMILY_PRESS_SOUND_PATH,
} from "../../../shared/build/places.mjs";
import { STYLE_END_ID } from "../../consts/page-markup.mjs";
import {
	DEFERRED_BOARD_FILE,
	TABLE_STYLE_FILE,
} from "../../consts/resource-addresses.mjs";
import { renderScreenClassScript } from "../../features/layout/layout.mjs";
import {
	COMPONENT_STYLE_FILE,
	SCREEN_STYLE_FILE,
	SOUND_FILE,
} from "../config.mjs";
import { renderWord } from "../content/locales.mjs";
import {
	config,
	screenClasses,
	screenConditions,
} from "../content/page-settings.mjs";
import {
	buildReviewOpening,
	isStateAddressMode,
} from "../../../shared/build/review-addresses.mjs";
import { readForestParameterNames } from "../content/page-addresses.mjs";
import { renderEarlyOpeningScript } from "./early-opening.mjs";
import { tableDimensionsStyle } from "./table-dimensions.mjs";

const renderDocumentHead = ({
	title,
	description,
	isGamePage,
	environment,
}) => {
	const names = readForestParameterNames();
	const opening = isGamePage
		? buildReviewOpening(environment, [
				names.state,
				names.screen,
				names.step,
				names.game,
				names.seats,
				names.turn,
				names.dialog,
				names.notice,
			])
		: "";
	return `<!DOCTYPE html>
<html style="${tableDimensionsStyle}" lang="en"${isGamePage ? ' class="script-not-ready"' : ""} data-product="${PRODUCT_ID}"${isGamePage ? ` data-board-views="${DEFERRED_BOARD_FILE}" data-part-list=""` : ""}>
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${renderWord("site.tabTitle", { title, site: renderWord("site.name") })}</title>
<meta name="description" content="${description}">
<meta name="color-scheme" content="dark">
<link rel="icon" href="${LOGO}">
<script>${renderScreenClassScript(screenClasses, screenConditions)}</script>
${isGamePage ? `<script>${renderEarlyOpeningScript(isStateAddressMode(environment))}${opening}</script>\n` : ""}<link rel="stylesheet" href="../${FAMILY_FONTS_PATH}">
<link rel="stylesheet" href="${STYLESHEET_FILE}">
<link rel="stylesheet" href="${COMPONENT_STYLE_FILE}">
${isGamePage ? "" : `<link rel="stylesheet" href="${TABLE_STYLE_FILE}">\n`}<link rel="stylesheet" href="${SCREEN_STYLE_FILE}">
${isGamePage ? `<script id="${STYLE_END_ID}" src="${SOUND_FILE}" defer></script>\n<script src="${SCRIPT_FILE}" defer></script>\n` : `<script src="../${FAMILY_PRESS_SOUND_PATH}" defer></script>\n`}</head>
`;
};

const renderTableDocumentHead = (environment = {}) =>
	renderDocumentHead({
		title: renderWord("site.title", {
			game: renderWord(`game.${config.firstGame}`),
		}),
		description: renderWord("site.description"),
		isGamePage: true,
		environment,
	});

const renderRulesDocumentHead = (game) =>
	renderDocumentHead({
		title: renderWord("deck.title", { game: renderWord(`game.${game}`) }),
		description: renderWord("site.rulesDescription"),
	});

export { renderDocumentHead, renderRulesDocumentHead, renderTableDocumentHead };
