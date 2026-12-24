// A page whole: its head (title, description, the icon, the stylesheets and scripts it loads), the skip link (the first
// stop), the family's bar, the phone's head, then the search, the side column and the main column (the one
// view of the page, Previous and Next, the foot) and the dialogs. A view is an area's page (its overview,
// its brief cards, or its empty shelf), or a card's page.

import { renderBar } from "../../shared/build/render-bar.mjs";
import { formatHtmlText } from "../../shared/markup/escape.mjs";
import { renderNoticeHost } from "../../shared/windows/render-notice-host.mjs";
import { VIEW_CARD } from "../consts/views.mjs";
import { drawing } from "./drawings.mjs";
import { readRawWord, renderWord, usedWordKeys } from "./locales.mjs";
import {
	buildRelativeAddress,
	FONTS_STYLESHEET_PATH,
	LOGO_PATH,
	PRESS_SOUND_PATH,
	SCRIPT_PATH,
	STYLESHEET_PATH,
} from "./paths.mjs";
import {
	about,
	masthead,
	reference,
	renderPageFoot,
	renderPagePhoneHead,
	search,
} from "./presentation.mjs";
import { siteIdentity } from "./read-reference.mjs";

// Every outward link uses the same silhouette, painted in the link's own colour.
const leavingMark = encodeURIComponent(drawing("leaving-mark"));

// the one line that runs before the page is drawn: the styles for a page with its script
const EARLY = `document.documentElement.classList.add('js');`;

// page: { at (its path under the built root), kind, area, card, steps ({ previous, next }), title, description, main
// (the view), masthead }
function renderPage(view, folder, buildStamp, pageAssets) {
	const { at: pagePath } = view;
	const titleSources = { site: { field: siteIdentity.name.ref } };
	const detail = view.card;
	if (view.area)
		titleSources[detail ? "area" : "page"] = { field: view.area.name.ref };
	if (detail) titleSources.card = { field: detail.name.ref };
	return `<!doctype html>
<html lang="en" data-product="cloudsoup"${detail ? ' class="on-card"' : ""}>
<head>
<meta charset="utf-8">
<style>:root { --leaving-mark: url("data:image/svg+xml,${leavingMark}"); }</style>
<meta name="viewport" content="width=device-width, initial-scale=1">
<title data-label-fill="${formatHtmlText(JSON.stringify(titleSources))}">${view.title}</title>
${view.description ? `<meta name="description" content="${view.description}">\n` : ""}<link rel="icon" href="${formatHtmlText(buildRelativeAddress(pagePath, LOGO_PATH))}">
<link rel="stylesheet" href="${formatHtmlText(buildRelativeAddress(pagePath, FONTS_STYLESHEET_PATH))}">
<link rel="stylesheet" href="${formatHtmlText(buildRelativeAddress(pagePath, STYLESHEET_PATH))}">
<script>${EARLY}</script>
<script src="${formatHtmlText(buildRelativeAddress(pagePath, SCRIPT_PATH))}" defer></script>
<script src="${formatHtmlText(buildRelativeAddress(pagePath, PRESS_SOUND_PATH))}" defer></script>
</head>
<body class="ft-page">
<a class="skip" href="#main" data-label="common.skip">${renderWord("common.skip")}</a>
${renderBar(folder, { used: usedWordKeys, templatePath: pageAssets.bar })}
<div class="app">
${search.renderSearchBlock(pagePath, view.area)}
<div class="drawer" id="drawer">
${renderPagePhoneHead()}
${reference.renderSideColumn(view, detail ? masthead.renderCardMasthead(pagePath, view.area) : masthead.renderAreaMasthead(pagePath, view.area?.bowlNames ?? []))}
</div>
<div class="main"><main id="main" tabindex="-1">
${view.main}
</main>
${view.kind === VIEW_CARD ? reference.renderStepsBar(view) : ""}
${renderPageFoot(pagePath, buildStamp, pageAssets.foot)}
</div>
</div>
${about.renderAboutSheet()}
${renderNoticeHost(readRawWord)}
</body>
</html>
`;
}

export { renderPage };
