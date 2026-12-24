// The page whole: its head (title, description, the icon, the stylesheets, the words the script reads, the scripts),
// the skip link (the first stop), the family's bar, the sprite, the hero, the list's five groups, the foot and About this page.

import { renderFoot as siteFoot } from "../../../shared/build/foot.mjs";
import { readLogoBody } from "../../../shared/build/logo.mjs";
import { writeBuildProblem } from "../../../shared/build/problems.mjs";
import { renderBar } from "../../../shared/build/render-bar.mjs";
import { renderNoticeHost } from "../../../shared/windows/render-notice-host.mjs";
import {
	GROUP_AHEAD,
	GROUP_GONE,
	GROUP_RENAMED,
	GROUP_UNDATED,
	GROUP_VERSIONS,
	PRODUCT_ID,
	GROUP_WORDS,
} from "../../consts/register-vocabulary.mjs";
import { renderAbout } from "../../features/about/about.mjs";
import { renderFoot } from "./foot-view.mjs";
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
	REGISTER_WORDS_ID,
} from "../../features/register/register.mjs";
import { renderHero } from "../../features/scene/scene.mjs";
import { renderAboutCredits, renderAwsReference } from "./about-credits.mjs";
import { renderDay, renderMonthYear } from "./date-text.mjs";
import { drawing } from "../content/drawings.mjs";
import { renderLeavingMark, renderOutwardLink } from "./entry-sources.mjs";
import {
	aboutWords,
	readRawWord,
	renderLabelledWord,
	renderWord,
	usedWordKeys,
} from "../content/locales.mjs";
import { scriptFile, stylesheetFile } from "../paths.mjs";
import { FAMILY_ADDRESS } from "../../../shared/build/places.mjs";
import {
	aboutRecord,
	checkedDay,
	checkedDayField,
	schedules,
} from "../content/read-register.mjs";
import { calculateLinePosition } from "../content/register-model.mjs";
import { formatRegisterPayload } from "../content/register-payload.mjs";
import {
	buildClosedGroups,
	buildDateDial,
	buildEndedGroups,
	buildQuarterGroups,
	buildTimeRuler,
	buildVersionPresentation,
	registerRenderers,
} from "../content/register-presentation.mjs";
import { renderRows } from "./render-entry-rows.mjs";

const LOGO_NAME = "cloud-sunset";

function renderPage({
	checkedOn,
	standing,
	icons = standing.icons,
	buildStamp,
	pageAssets,
}) {
	const renderEntryRows = (items) => renderRows(items, { checkedOn, icons });
	const renderDeferredEntryRows = (items) =>
		renderRows(items, { checkedOn, icons, deferArtwork: true });
	const style = `--now-position:${calculateLinePosition(checkedOn)};--rise-fraction:${standing.rise};--night:${standing.night}`;
	const hero = {
		recordedDay: standing.recordedDay,
		recordedDayField: standing.recordedDayField,
		renderDay,
		renderLabelledWord,
		drawing,
		renderWord,
		readLogo: () => readLogoBody(LOGO_NAME, pageAssets.logos),
		writeBuildProblem,
		slots: {
			next: () => renderNextToGo(standing.next, registerRenderers),
			ruler: () => renderTimeRuler(buildTimeRuler(), renderMonthYear),
			dial: () => renderDateDial(buildDateDial(checkedOn), registerRenderers),
			tiles: () =>
				renderTiles({
					periods: standing.periodTiles,
					gone: standing.goneCount,
					checkedOn,
					words: registerRenderers,
				}),
			soon: () => renderSoonKey(renderLabelledWord),
		},
	};
	return `<!DOCTYPE html>
<html lang="en" data-product="${PRODUCT_ID}" style="${style}">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${renderWord("site.title")}</title>
<meta name="description" content="${renderWord("site.description")}">
<meta name="color-scheme" content="dark">
<link rel="icon" href="${FAMILY_ADDRESS}logos/${LOGO_NAME}.svg">
<link rel="stylesheet" href="${FAMILY_ADDRESS}fonts/fonts.css">
<link rel="stylesheet" href="${stylesheetFile}">
<script type="application/json" id="${REGISTER_WORDS_ID}">${formatRegisterPayload(checkedOn, standing)}</script>
<script src="${FAMILY_ADDRESS}sound/press.js" defer></script>
<script src="${scriptFile}" defer></script>
</head>
<body>
${renderLabelledWord("site.skip", { tag: "a", attrs: ' class="skip-link" href="#register"' })}
<header>${renderBar(PRODUCT_ID, { used: usedWordKeys, templatePath: pageAssets.bar })}</header>
${drawing("sprite")}

<main>
${renderHero(hero)}
${renderSearch(registerRenderers)}

<div id="register">
${renderEntryContext(renderLabelledWord)}
<section class="section section-ends" id="${GROUP_AHEAD}" aria-labelledby="${GROUP_AHEAD}-title">
${renderGroupHead({ renderLabelledWord, groupId: GROUP_AHEAD, titleKey: GROUP_WORDS[GROUP_AHEAD], meaningKey: "meaning.endDateSet", art: drawing("group-ends") })}
<div class="section-body">
${renderQuarters(buildQuarterGroups(standing, checkedOn), renderEntryRows, renderLabelledWord)}
</div>
</section>

<section class="section section-no-new-customers" id="${GROUP_UNDATED}" aria-labelledby="${GROUP_UNDATED}-title">
${renderGroupHead({ renderLabelledWord, groupId: GROUP_UNDATED, titleKey: GROUP_WORDS[GROUP_UNDATED], meaningKey: "meaning.noNewCustomers", art: drawing("group-undated") })}
<div class="section-body">${renderSince(buildClosedGroups(standing.closedGroups), renderEntryRows, registerRenderers)}</div>
</section>

<section class="section group-section-shut-down" id="${GROUP_GONE}" aria-labelledby="${GROUP_GONE}-title">
${renderGroupHead({ renderLabelledWord, groupId: GROUP_GONE, titleKey: GROUP_WORDS[GROUP_GONE], meaningKey: "meaning.shutDown", art: drawing("group-shut-down") })}
<div class="section-body">
${renderShutDownLine()}
${renderYears(buildEndedGroups(standing.endedGroups), renderDeferredEntryRows, registerRenderers)}
</div>
</section>

<section class="section section-renamed" id="${GROUP_RENAMED}" aria-labelledby="${GROUP_RENAMED}-title">
${renderGroupHead({ renderLabelledWord, groupId: GROUP_RENAMED, titleKey: GROUP_WORDS[GROUP_RENAMED], meaningKey: "meaning.renamed", art: drawing("group-renamed") })}
<div class="section-body">${renderEntryRows(standing.renamed)}</div>
</section>

<section class="section section-versions" id="${GROUP_VERSIONS}" aria-labelledby="${GROUP_VERSIONS}-title">
${renderGroupHead({ renderLabelledWord, groupId: GROUP_VERSIONS, titleKey: "group.versions", meaningKey: "meaning.versions", art: drawing("group-versions"), extra: renderSchedules(schedules, registerRenderers) })}
<div class="section-body">${renderVersions(buildVersionPresentation(standing), renderEntryRows, registerRenderers)}</div>
</section>
</div>
</main>

${renderFoot(buildStamp, pageAssets.foot, { siteFoot, drawing, about: aboutWords, used: usedWordKeys, readRawWord, renderLeavingMark })}
${renderAbout({ about: aboutWords, product: PRODUCT_ID, record: aboutRecord, checkedDay, checkedDayField, renderDay, renderLabelledWord, renderWord, renderAboutCredits, renderAwsReference, renderOutwardLink })}
${renderNoticeHost(readRawWord)}
</body>
</html>
`;
}

export { renderPage };
