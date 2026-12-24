// The foot: the family's one design (src/shared/build/foot.mjs) in Forest's dress (three firs at the clearing's edge, then
// one row, centred, stacked on a phone): the two lines, the maker (a new tab), and "About this page" (a button where
// the script is; on the deck's sheet a link to the page that holds the dialog). Its words are the family's one text.
import { renderFoot as renderFamilyFoot } from "../../../shared/build/foot.mjs";

const ABOUT_PAGE = "index.html#about";

function renderFoot({
	isAboutLink,
	buildStamp,
	templatePath,
	aboutTitle,
	scene,
	aboutWords,
	used,
	newTab,
	wordJoiner,
}) {
	const aboutLabel = `<span class="press-face" data-label="about.title">${aboutTitle}</span>`;
	const about = isAboutLink
		? `<a class="press-control foot-about" href="${ABOUT_PAGE}">${aboutLabel}</a>`
		: `<button class="press-control foot-about" type="button" data-opens="about" aria-haspopup="dialog">${aboutLabel}</button>`;
	return (
		renderFamilyFoot({
			templatePath,
			...buildStamp,
			page: "cloudforest/index.html",
			aboutWords,
			used,
			scene,
			newTab,
			about,
		}).replaceAll("&#8288;", wordJoiner) + "\n"
	);
}

export { renderFoot };
