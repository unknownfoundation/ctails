import { ABOUT_SHEET_ID } from "../../../shared/consts/window-state.mjs";
import {
	buildFootPresentation,
	renderFoot as renderFamilyFoot,
	renderFootScene,
} from "../../../shared/build/foot.mjs";
import { HOME_PAGE } from "../../consts/resource-addresses.mjs";
import { renderDrawing } from "../content/drawings.mjs";
import {
	aboutWords,
	readSiteWord,
	renderWord,
	renderWordSpan,
	applyUsedWord,
} from "../content/locales.mjs";
import { HOME_ADDRESS } from "../paths.mjs";

const ABOUT_PAGE = `${HOME_PAGE}#${ABOUT_SHEET_ID}`;

const renderFoot = ({
	isAboutLink,
	buildStamp,
	templatePath,
	aboutTitle,
	scene,
	aboutWords: footWords,
	recordWord,
	newTab,
	wordJoiner,
}) => {
	const aboutLabel = `<span class="press-face" data-label="about.title">${aboutTitle}</span>`;
	const about = isAboutLink
		? `<a class="press-control foot-about" href="${ABOUT_PAGE}">${aboutLabel}</a>`
		: `<button class="press-control foot-about" type="button" data-opens="${ABOUT_SHEET_ID}" aria-haspopup="dialog">${aboutLabel}</button>`;
	return `${renderFamilyFoot({
		presentation: buildFootPresentation({ templatePath, page: HOME_ADDRESS }),
		...buildStamp,
		aboutWords: footWords,
		recordWord,
		scene,
		newTab,
		about,
	}).replaceAll("&#8288;", wordJoiner)}\n`;
};

export const renderPageFoot = (options) =>
	renderFoot({
		...options,
		scene: renderFootScene(renderDrawing("foot-scene")),
		aboutTitle: renderWord("about.title"),
		aboutWords,
		recordWord: applyUsedWord,
		newTab: readSiteWord("common.newTab"),
		wordJoiner: () => renderWordSpan("link.wordJoiner"),
	});
