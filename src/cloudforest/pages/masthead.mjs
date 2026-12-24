// One drawing of the logo in every masthead, so its star replays on a press wherever it stands; rules pages keep
// the small home link.
// The loading screen needs the mark before the table's controls are available.
import { buildLogoParts } from "../../shared/build/logo.mjs";
import { renderWord } from "./locales.mjs";
import { drawing } from "./drawings.mjs";
import { writeBuildProblem } from "../../shared/build/problems.mjs";

const LARGE_LOGO = 72;
const SMALL_LOGO = 40;
// where the family's logo holds its star: the part the large masthead turns
const STAR = '<path fill="#efbf55" d="M54 4';

let drawnLogoCount = 0;

const renderMastheadWords = (star = "") =>
	`<span class="masthead-name"><span class="masthead-cloud" data-label="masthead.cloud">${renderWord("masthead.cloud")}</span> <span class="masthead-wordmark" data-label="bar.products.cloudforest">${renderWord("bar.products.cloudforest")}${star}</span></span>`;
const renderSmallLogo = (logosFolder) =>
	renderInlineLogo(SMALL_LOGO, logosFolder);

const renderLargeMasthead = (logosFolder) =>
	`<div class="masthead-block masthead-large"><h1 class="masthead-content">${renderInlineLogo(LARGE_LOGO, logosFolder)}${renderMastheadWords(drawing("masthead-star"))}</h1></div>`;
const renderSmallMasthead = (logosFolder) =>
	`<div class="masthead-block masthead-small"><p class="masthead-content">${renderSmallLogo(logosFolder)}${renderMastheadWords()}</p></div>`;
const renderHomeMasthead = (logosFolder) =>
	`<div class="masthead-block masthead-small"><a class="masthead-content" href="index.html">${renderSmallLogo(logosFolder)}${renderMastheadWords()}</a></div>`;

function renderInlineLogo(size, logosFolder) {
	const parts = buildLogoParts("cloud-forest", STAR, logosFolder);
	if (!parts) {
		writeBuildProblem(
			"the logo cloud-forest.svg has no star where the build looks for it",
		);
		return "";
	}
	// the catalogue, the opening and the table's heads stand on one page: every drawing keeps ids of its own, numbered
	// in the build's fixed order so two builds give the same bytes
	drawnLogoCount += 1;
	const prefix = `mh-${drawnLogoCount}-`;
	const [logo, star] = parts.map((part) =>
		part.replaceAll('"mh-', `"${prefix}`).replaceAll("#mh-", `#${prefix}`),
	);
	return drawing("masthead-logo", { logo, star, size });
}

export { renderLargeMasthead, renderSmallMasthead, renderHomeMasthead };
