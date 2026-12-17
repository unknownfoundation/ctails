// A page whole: its head (title, description, the icon, the stylesheets and scripts it loads), the skip link (the first
// stop), the family's bar, the phone's head, then the search, the side column and the main column (the one
// view of the page, Previous and Next, the foot) and the dialogs. A view is an area's page (its overview,
// its brief cards, or its empty shelf), or a card's page.
import { renderNoticeHost } from "../../shared/windows/render-notice-host.mjs";
import { renderField } from "./field-markup.mjs";
import { formatHtmlText } from "../../shared/markup/escape.mjs";
import {
	readRawWord,
	renderLabelledWord,
	renderWord,
	usedWordKeys,
} from "./locales.mjs";
import { groupById, siteIdentity } from "./read-reference.mjs";
import {
	FONTS_STYLESHEET_PATH,
	LOGO_PATH,
	PRESS_SOUND_PATH,
	SCRIPT_PATH,
	STYLESHEET_PATH,
	buildRelativeAddress,
	buildCardPagePath,
} from "./paths.mjs";
import { drawing } from "./drawings.mjs";
import { VIEW_CARD } from "../consts/views.mjs";
import { renderBar } from "../../shared/build/render-bar.mjs";
import { renderSearchBlock } from "../features/search/views/search.mjs";
import { renderSideColumn } from "../features/reference/views/side-column.mjs";
import {
	renderAreaMasthead,
	renderCardMasthead,
} from "../features/masthead/masthead-view.mjs";
import { renderFoot } from "../features/foot/foot-view.mjs";
import { renderAboutSheet } from "../features/about/about-view.mjs";

// Every outward link uses the same silhouette, painted in the link's own colour.
const leavingMark = encodeURIComponent(drawing("leaving-mark"));

// the one line that runs before the page is drawn: the styles for a page with its script
const EARLY = `document.documentElement.classList.add('js');`;

// Follow the direction with the destination's area or group when it changes.
function renderStepLabel(view, page, word) {
	const isOtherArea = view.area.id !== page.area.id;
	if (!isOtherArea && view.card.group === page.card.group)
		return renderLabelledWord(word);
	const place = isOtherArea
		? view.area.name
		: groupById.get(view.card.group).name;
	return renderLabelledWord("steps.context", {
		fill: { step: renderLabelledWord(word), place: renderField(place) },
		sources: { step: { label: word }, place: { field: place.ref } },
	});
}

// Previous and Next: two quiet links to the views before and after this one in the site's order, each naming it;
// the first view has no Previous and the last no Next
function renderStepsBar(page) {
	const { at: pagePath, steps } = page;
	const link = (view, { id, word, before = "", after = "" }) =>
		view
			? `<a class="action-button quiet-button step" id="${id}" href="${formatHtmlText(buildRelativeAddress(pagePath, buildCardPagePath(view.area.id, view.card.id)))}"><span><span class="step-label">${before}${renderStepLabel(view, page, word)}${after}</span> <span class="step-name">${renderField(view.card.shortName)}</span></span></a>`
			: "";
	return `<nav class="soup-bar" id="bar" aria-label="${renderWord("steps.navigation")}" hidden>
${link(steps.previous, { id: "prev", word: "steps.previous", before: drawing("arrow-previous") })}
${link(steps.next, { id: "next", word: "steps.next", after: drawing("arrow-next") })}
</nav>`;
}

const renderPhoneHead = () => `<header class="topbar" id="topbar" hidden>
<button class="press-control areas-button" id="services" type="button" aria-label="${renderWord("areas.heading")}" data-label-aria="areas.heading" aria-expanded="false" aria-controls="side"><span class="press-face">${renderLabelledWord("areas.heading")}</span></button>
<div class="phone-head-masthead"></div>
<button class="icon-btn press-control" id="search-open" type="button" aria-label="${renderWord("search.label")}" data-label-aria="search.label" aria-expanded="false" aria-controls="search"><span class="press-face">${drawing("magnifier")}</span></button>
</header>`;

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
${renderSearchBlock(pagePath, view.area)}
<div class="drawer" id="drawer">
${renderPhoneHead()}
${renderSideColumn(view, detail ? renderCardMasthead(pagePath, view.area) : renderAreaMasthead(pagePath, view.area?.bowlNames ?? []))}
</div>
<div class="main"><main id="main" tabindex="-1">
${view.main}
</main>
${view.kind === VIEW_CARD ? renderStepsBar(view) : ""}
${renderFoot(pagePath, buildStamp, pageAssets.foot)}
</div>
</div>
${renderAboutSheet()}
${renderNoticeHost(readRawWord)}
</body>
</html>
`;
}

export { renderPage };
