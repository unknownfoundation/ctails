// The masthead: large on the home, where it is the page's h1, its logo drawn into the page from the shared file
// (scripts/build/logo.mjs), so that its aerostat alone can rise once as the page opens and again at a press; small on
// a question and on the end, one line, a link home, the logo's file.
import { logoParts } from "../../../../../scripts/build/logo.mjs";
import { T } from "../../../pages/locales.mjs";
import { escapeHtml as E } from "../../../../shared/lib/escape.mjs";
import { fillMarkup, labelAttributes } from "../../../shared/marked-words.mjs";
import { LOGO_ADDRESS, HOME_ADDRESS } from "../../../pages/paths.mjs";
import { drawing } from "../../../pages/drawings.mjs";
import { warn } from "../../../../../scripts/build/problems.mjs";

// where the family's logo holds its aerostat: the group the large masthead lifts
const AEROSTAT_GROUP = '<g transform="translate(44 3)';
const LOGO_SMALL = 40;

function renderMastheadLogo() {
	const parts = logoParts("cloud-balloon", AEROSTAT_GROUP);
	if (!parts) {
		warn(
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
		cloud: '<span class="mh-cloud">' + T("masthead.cloud") + "</span>",
		product:
			'<span class="mh-word">' + T("bar.products.cloudballoon") + "</span>",
	});
	return (
		'<span class="mh-name"' +
		labelAttributes("site.masthead", fill, E) +
		">" +
		words +
		"</span>"
	);
}
const renderLargeMasthead = () =>
	`<header class="mh mh-large"><h1 class="mh-in" id="home-h" tabindex="-1">${renderMastheadLogo()}${renderMastheadName()}</h1></header>`;
const renderSmallMasthead = () =>
	`<div class="mh mh-small"><a class="mh-in" href="${HOME_ADDRESS}"><img class="mh-logo" src="${LOGO_ADDRESS}" alt="" width="${LOGO_SMALL}" height="${LOGO_SMALL}">${renderMastheadName()}</a></div>`;

export { renderLargeMasthead, renderSmallMasthead };
