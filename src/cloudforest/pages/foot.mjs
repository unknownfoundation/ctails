// The foot: the family's one design (src/shared/build/foot.mjs) in Forest's dress (three firs at the clearing's edge, then
// one row, centred, stacked on a phone): the two lines, the maker (a new tab), and "About this page" (a button where
// the script is; on the deck's sheet a link to the page that holds the dialog). Its words are the family's one text.
import {
	renderFoot as siteFoot,
	renderFootScene,
} from "../../shared/build/foot.mjs";
import { T, ABOUT, siteWord, used, wordSpan } from "./locales.mjs";
import { drawing } from "./drawings.mjs";

const ABOUT_PAGE = "index.html#about";

function renderFoot({ isAboutLink, buildStamp, templatePath }) {
	const aboutLabel = `<span class="press-face" data-label="about.title">${T("about.title")}</span>`;
	const about = isAboutLink
		? `<a class="press-control ft-about" href="${ABOUT_PAGE}">${aboutLabel}</a>`
		: `<button class="press-control ft-about" type="button" data-opens="about" aria-haspopup="dialog">${aboutLabel}</button>`;
	return (
		siteFoot({
			templatePath,
			...buildStamp,
			page: "cloudforest/index.html",
			ABOUT,
			used,
			scene: renderFootScene(drawing("foot-scene")),
			newTab: siteWord("common.newTab"),
			about,
		}).replaceAll("&#8288;", () => wordSpan("link.wordJoiner")) + "\n"
	);
}

export { renderFoot };
