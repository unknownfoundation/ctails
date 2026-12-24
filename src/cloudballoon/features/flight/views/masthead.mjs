// The masthead: large on the home, where it is the page's h1, its logo drawn into the page from the shared file
// (src/shared/build/logo.mjs), so that its aerostat alone can rise once as the page opens and again at a press; small on
// a question and on the end, one line, a link home, the logo's file.
import { buildLogoParts } from "../../../../shared/build/logo.mjs";
import { T } from "../../../pages/locales.mjs";
import { formatHtmlText } from "../../../../shared/markup/escape.mjs";
import { fillMarkup, labelAttributes } from "../../../shared/marked-words.mjs";
import { LOGO_ADDRESS, HOME_ADDRESS } from "../../../pages/paths.mjs";
import { drawing } from "../../../pages/drawings.mjs";
import { writeBuildProblem } from "../../../../shared/build/problems.mjs";

// where the family's logo holds its aerostat: the group the large masthead lifts
const AEROSTAT_GROUP = '<g transform="translate(44 3)';
const LOGO_SMALL = 40;

function renderMastheadLogo(logosFolder) {
	const parts = buildLogoParts("cloud-balloon", AEROSTAT_GROUP, logosFolder);
	if (!parts) {
		writeBuildProblem(
			"the logo cloud-balloon.svg has no aerostat group where the build looks for it",
		);
		return "";
	}
	return drawing("masthead-logo", { logo: parts[0], aerostat: parts[1] });
}

function renderMastheadName() {
	const fill = {
		cloud: { label: "masthead.cloud" },
		product: { label: "bar.products.cloudballoon" },
	};
	const words = fillMarkup(T("site.masthead"), {
		cloud: '<span class="masthead-cloud">' + T("masthead.cloud") + "</span>",
		product:
			'<span class="masthead-wordmark">' +
			T("bar.products.cloudballoon") +
			"</span>",
	});
	return (
		'<span class="masthead-name"' +
		labelAttributes("site.masthead", fill, formatHtmlText) +
		">" +
		words +
		"</span>"
	);
}
const renderLargeMasthead = (logosFolder) =>
	`<header class="masthead-block masthead-large"><h1 class="masthead-content" id="home-h" tabindex="-1">${renderMastheadLogo(logosFolder)}${renderMastheadName()}</h1></header>`;
const renderSmallMasthead = () =>
	`<div class="masthead-block masthead-small"><a class="masthead-content" href="${HOME_ADDRESS}"><img class="masthead-logo" src="${LOGO_ADDRESS}" alt="" width="${LOGO_SMALL}" height="${LOGO_SMALL}">${renderMastheadName()}</a></div>`;

export { renderLargeMasthead, renderSmallMasthead };
