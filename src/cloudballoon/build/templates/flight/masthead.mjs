// The masthead: large on the home, where it is the page's h1, its logo drawn into the page from the shared file
// (src/shared/build/logo.mjs), so that its aerostat alone can rise once as the page opens and again at a press; small on
// a question and on the end, one line, a link home, the logo's file.
import { formatHtmlText } from "../../../../shared/markup/escape.mjs";
import { HOME_ADDRESS } from "../../../consts/home-address.mjs";
import {
	renderFilledMarkup,
	renderLabelAttributes,
} from "../../../shared/marked-words.mjs";

const LOGO_SMALL = 40;

const renderMastheadName = (renderWord) => {
	const fill = {
		cloud: { label: "masthead.cloud" },
		product: { label: "bar.products.cloudballoon" },
	};
	const words = renderFilledMarkup(renderWord("site.masthead"), {
		cloud:
			'<span class="masthead-cloud">' +
			renderWord("masthead.cloud") +
			"</span>",
		product:
			'<span class="masthead-wordmark">' +
			renderWord("bar.products.cloudballoon") +
			"</span>",
	});
	return (
		'<span class="masthead-name"' +
		renderLabelAttributes("site.masthead", fill, formatHtmlText) +
		">" +
		words +
		"</span>"
	);
};

const renderLargeMasthead = ({ logo, renderWord }) =>
	`<header class="masthead-block masthead-large"><h1 class="masthead-content" id="home-heading" tabindex="-1">${logo}${renderMastheadName(renderWord)}</h1></header>`;

const renderSmallMasthead = ({ logoAddress, renderWord }) =>
	`<div class="masthead-block masthead-small"><a class="masthead-content" href="${HOME_ADDRESS}"><img class="masthead-logo" src="${logoAddress}" alt="" width="${LOGO_SMALL}" height="${LOGO_SMALL}">${renderMastheadName(renderWord)}</a></div>`;

export { renderLargeMasthead, renderSmallMasthead };
