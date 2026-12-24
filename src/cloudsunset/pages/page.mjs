// The page whole: its head (title, description, the icon, the stylesheets, the words the script reads, the scripts),
// the skip link (the first stop), the family's bar, the sprite, the hero, the list's five groups, the foot and About this page.

import { renderFoot as siteFoot } from "../../shared/build/foot.mjs";
import { readLogoBody } from "../../shared/build/logo.mjs";
import { writeBuildProblem } from "../../shared/build/problems.mjs";
import { renderBar } from "../../shared/build/render-bar.mjs";
import { renderNoticeHost } from "../../shared/windows/render-notice-host.mjs";
import {
	GROUP_AHEAD,
	GROUP_GONE,
	GROUP_RENAMED,
	GROUP_UNDATED,
	GROUP_VERSIONS,
} from "../consts/register-vocabulary.mjs";
import { renderAbout } from "../features/about/about.mjs";
import { renderFoot } from "../features/foot/foot-view.mjs";
import {
	renderDateDial,
	renderEntryContext,
	renderGroupHead,
	renderNextToGo,
	renderQuarters,
	renderSchedules,
	renderSearch,
	renderShutDownLine,
	renderSince,
	renderSoonKey,
	renderTiles,
	renderTimeRuler,
	renderVersions,
	renderYears,
} from "../features/register/register.mjs";
import { renderHero } from "../features/scene/scene.mjs";
import { renderAboutCredits, renderAwsReference } from "./about-credits.mjs";
import { renderDay, renderMonthYear } from "./date-text.mjs";
import { drawing } from "./drawings.mjs";
import { renderLeavingMark, renderOutwardLink } from "./entry-sources.mjs";
import {
	ABOUT_WORDS,
	readRawWord,
	renderLabelledWord,
	renderWord,
	usedWordKeys,
} from "./locales.mjs";
import { SITE_CONFIG } from "./page-settings.mjs";
import {
	CROSS_PRODUCT_ADDRESS,
	PRODUCT_ID,
	SCRIPT_FILE,
	STYLESHEET_FILE,
} from "./paths.mjs";
import {
	ABOUT_RECORD,
	CHECKED_DAY,
	CHECKED_DAY_FIELD,
	SCHEDULES,
} from "./read-register.mjs";
import { calculateLinePosition } from "./register-model.mjs";
import { serializeRegisterPayload } from "./register-payload.mjs";
import {
	prepareClosedGroups,
	prepareDateDial,
	prepareEndedGroups,
	prepareQuarters,
	prepareTimeRuler,
	prepareVersionGroups,
	registerWords,
} from "./register-presentation.mjs";
import { renderRows } from "./render-entry-rows.mjs";

function renderPage(
	checkedOn,
	standing,
	icons = standing.icons,
	buildStamp,
	pageAssets,
) {
	const rows = (items) => renderRows(items, { checkedOn, icons });
	const deferredRows = (items) =>
		renderRows(items, { checkedOn, icons, deferArtwork: true });
	const style = `--now-t:${calculateLinePosition(checkedOn)};--share:${standing.share};--rise-f:${standing.rise};--night:${standing.night}`;
	const hero = {
		recordedDay: standing.recordedDay,
		recordedDayField: standing.recordedDayField,
		renderDay,
		renderLabelledWord,
		drawing,
		renderWord,
		readLogo: () => readLogoBody("cloud-sunset", pageAssets.logos),
		writeBuildProblem,
		slots: {
			next: () => renderNextToGo(standing.next, registerWords),
			ruler: () => renderTimeRuler(prepareTimeRuler(), renderMonthYear),
			dial: () => renderDateDial(prepareDateDial(checkedOn), registerWords),
			tiles: () =>
				renderTiles(
					standing.periodTiles,
					standing.goneCount,
					checkedOn,
					registerWords,
				),
			soon: () => renderSoonKey(renderLabelledWord),
		},
	};
	return `<!DOCTYPE html>
<html lang="en" data-product="${SITE_CONFIG.productId}" style="${style}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${renderWord("site.title")}</title>
<meta name="description" content="${renderWord("site.description")}">
<meta name="color-scheme" content="dark">
<link rel="icon" href="${CROSS_PRODUCT_ADDRESS}logos/cloud-sunset.svg">
<link rel="stylesheet" href="${CROSS_PRODUCT_ADDRESS}fonts/fonts.css">
<link rel="stylesheet" href="${STYLESHEET_FILE}">
<script type="application/json" id="sunset-words">${serializeRegisterPayload(checkedOn, standing)}</script>
<script src="../shared/sound/press.js" defer></script>
<script src="${SCRIPT_FILE}" defer></script>
</head>
<body>
${renderLabelledWord("site.skip", { tag: "a", attrs: ' class="skip-link" href="#register"' })}
<header>${renderBar(PRODUCT_ID, { used: usedWordKeys, templatePath: pageAssets.bar })}</header>
${drawing("sprite")}

<main>
${renderHero(hero)}
${renderSearch(registerWords)}

<div id="register">
${renderEntryContext(renderLabelledWord)}
<section class="sec sec-ends" id="${GROUP_AHEAD}" aria-labelledby="${GROUP_AHEAD}-title">
${renderGroupHead(renderLabelledWord, GROUP_AHEAD, "status.endDateSet", "meaning.endDateSet", drawing("group-ends"))}
<div class="sec-body">
${renderQuarters(prepareQuarters(standing, checkedOn), rows, renderLabelledWord)}
</div>
</section>

<section class="sec sec-nnc" id="${GROUP_UNDATED}" aria-labelledby="${GROUP_UNDATED}-title">
${renderGroupHead(renderLabelledWord, GROUP_UNDATED, "status.noNewCustomers", "meaning.noNewCustomers", drawing("group-undated"))}
<div class="sec-body">${renderSince(prepareClosedGroups(standing.closedGroups), rows, registerWords)}</div>
</section>

<section class="sec group-section-shut-down" id="${GROUP_GONE}" aria-labelledby="${GROUP_GONE}-title">
${renderGroupHead(renderLabelledWord, GROUP_GONE, "status.ended", "meaning.shutDown", drawing("group-shut-down"))}
<div class="sec-body">
${renderShutDownLine()}
${renderYears(prepareEndedGroups(standing.endedGroups), deferredRows, registerWords)}
</div>
</section>

<section class="sec sec-renamed" id="${GROUP_RENAMED}" aria-labelledby="${GROUP_RENAMED}-title">
${renderGroupHead(renderLabelledWord, GROUP_RENAMED, "status.renamed", "meaning.renamed", drawing("group-renamed"))}
<div class="sec-body">${rows(standing.renamed)}</div>
</section>

<section class="sec sec-versions" id="${GROUP_VERSIONS}" aria-labelledby="${GROUP_VERSIONS}-title">
${renderGroupHead(renderLabelledWord, GROUP_VERSIONS, "group.versions", "meaning.versions", drawing("group-versions"), renderSchedules(SCHEDULES, registerWords))}
<div class="sec-body">${renderVersions(prepareVersionGroups(standing), rows, registerWords)}</div>
</section>
</div>
</main>

${renderFoot(buildStamp, pageAssets.foot, { siteFoot, drawing, about: ABOUT_WORDS, used: usedWordKeys, readRawWord, renderLeavingMark })}
${renderAbout({ about: ABOUT_WORDS, product: PRODUCT_ID, record: ABOUT_RECORD, checkedDay: CHECKED_DAY, checkedDayField: CHECKED_DAY_FIELD, renderDay, renderLabelledWord, renderWord, renderAboutCredits, renderAwsReference, renderOutwardLink })}
${renderNoticeHost(readRawWord)}
</body>
</html>
`;
}

export { renderPage };
