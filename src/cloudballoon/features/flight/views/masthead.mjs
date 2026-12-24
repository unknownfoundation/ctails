// The masthead: large on the home, where it is the page's h1, its logo drawn into the page from the shared file
// (src/shared/build/logo.mjs), so that its aerostat alone can rise once as the page opens and again at a press; small on
// a question and on the end, one line, a link home, the logo's file.
import { formatHtmlText } from "../../../../shared/markup/escape.mjs";
import { fillMarkup, labelAttributes } from "../../../shared/marked-words.mjs";
import { HOME_ADDRESS } from "../../../consts/home-address.mjs";

const LOGO_SMALL = 40;
function renderMastheadName(T) {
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
const renderLargeMasthead = ({ logo, T }) =>
	`<header class="masthead-block masthead-large"><h1 class="masthead-content" id="home-h" tabindex="-1">${logo}${renderMastheadName(T)}</h1></header>`;
const renderSmallMasthead = ({ logoAddress, T }) =>
	`<div class="masthead-block masthead-small"><a class="masthead-content" href="${HOME_ADDRESS}"><img class="masthead-logo" src="${logoAddress}" alt="" width="${LOGO_SMALL}" height="${LOGO_SMALL}">${renderMastheadName(T)}</a></div>`;

export { renderLargeMasthead, renderSmallMasthead };
