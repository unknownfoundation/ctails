// Reuse the logo drawing while keeping each masthead's inline identifiers distinct.

import { buildLogoParts } from "../../../shared/build/logo.mjs";
import { writeBuildProblem } from "../../../shared/build/problems.mjs";
import { HOME_PAGE } from "../../consts/resource-addresses.mjs";
import { renderDrawing } from "../content/drawings.mjs";
import { renderWord } from "../content/locales.mjs";

const LARGE_LOGO = 72;

export const MASTHEAD_LOGO_NUMBERS = Object.freeze({
	opening: 1,
	catalogue: 2,
	table: 3,
	ending: 4,
});

const SMALL_LOGO = 40;

// where the family's logo holds its star: the part the large masthead turns
const STAR = '<path fill="#efbf55" d="M54 4';

const renderMastheadWords = (star = "") =>
	`<span class="masthead-name"><span class="masthead-cloud" data-label="masthead.cloud">${renderWord("masthead.cloud")}</span> <span class="masthead-wordmark" data-label="bar.products.cloudforest">${renderWord("bar.products.cloudforest")}${star}</span></span>`;

const renderInlineLogo = (size, logosFolder, logoNumber) => {
	const parts = buildLogoParts("cloud-forest", STAR, logosFolder);
	if (!parts) {
		writeBuildProblem(
			"the logo cloud-forest.svg has no star where the build looks for it",
		);
		return "";
	}
	// the catalogue, the opening and the table's heads stand on one page: every drawing keeps ids of its own, numbered
	// in the build's fixed order so two builds give the same bytes
	const prefix = `masthead-${logoNumber}-`;
	const [logo, star] = parts.map((part) =>
		part
			.replaceAll('"masthead-', `"${prefix}`)
			.replaceAll("#masthead-", `#${prefix}`),
	);
	return renderDrawing("masthead-logo", { logo, star, size });
};

const renderSmallLogo = (logosFolder, logoNumber) =>
	renderInlineLogo(SMALL_LOGO, logosFolder, logoNumber);

const renderLargeMasthead = (logosFolder) =>
	`<div class="masthead-block masthead-large"><h1 class="masthead-content">${renderInlineLogo(LARGE_LOGO, logosFolder, MASTHEAD_LOGO_NUMBERS.catalogue)}${renderMastheadWords(renderDrawing("masthead-star"))}</h1></div>`;

const renderSmallMasthead = (logosFolder, logoNumber) =>
	`<div class="masthead-block masthead-small"><p class="masthead-content">${renderSmallLogo(logosFolder, logoNumber)}${renderMastheadWords()}</p></div>`;

const renderHomeMasthead = (logosFolder) =>
	`<div class="masthead-block masthead-small"><a class="masthead-content" href="${HOME_PAGE}">${renderSmallLogo(logosFolder, MASTHEAD_LOGO_NUMBERS.ending)}${renderMastheadWords()}</a></div>`;

export { renderHomeMasthead, renderLargeMasthead, renderSmallMasthead };
