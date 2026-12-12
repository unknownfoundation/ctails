// The foot: the family's one design (scripts/build/foot.mjs) in Forest's dress (three firs at the clearing's edge, then
// one row, centred, stacked on a phone): the two lines, the maker (a new tab), and "About this page" (a button where
// the script is; on the deck's sheet a link to the page that holds the dialog). Its words are the family's one text.
import { foot as siteFoot, sceneOf } from "../../../scripts/build/foot.mjs";
import { T, ABOUT, used, wordSpan } from "../pages/locales.mjs";
import { drawing } from "../pages/drawings.mjs";

const ABOUT_PAGE = "index.html#about";

function renderFoot({ isAboutLink, buildStamp }) {
	const aboutLabel = `<span class="pr-face" data-label="about.title">${T("about.title")}</span>`;
	const about = isAboutLink
		? `<a class="pr ft-about" href="${ABOUT_PAGE}">${aboutLabel}</a>`
		: `<button class="pr ft-about" type="button" data-opens="about" aria-haspopup="dialog">${aboutLabel}</button>`;
	return (
		siteFoot({
			...buildStamp,
			page: "cloudforest/index.html",
			ABOUT,
			used,
			scene: sceneOf(drawing("foot-scene")),
			newTab: T("common.newTab"),
			about,
		}).replaceAll("&#8288;", () => wordSpan("link.wordJoiner")) + "\n"
	);
}

export { renderFoot };
