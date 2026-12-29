// The page whole: its head (title, description, the icon, the stylesheets, the words the script reads, the scripts),
// the family's bar, the sprite, the hero, the list's five groups, the foot and About this page.

import { parameters } from "../content/page-settings.mjs";
import { renderFoot as siteFoot } from "../../../shared/build/foot.mjs";
import {
	FAMILY_ADDRESS,
	FAMILY_FONTS_PATH,
	FAMILY_PRESS_SOUND_PATH,
} from "../../../shared/build/places.mjs";
import { renderBar } from "../../../shared/build/render-bar.mjs";
import { buildReviewOpening } from "../../../shared/build/review-addresses.mjs";
import { renderNoticeHost } from "../../../shared/windows/render-notice-host.mjs";
import {
	LOGO_NAME,
	PRODUCT_ID,
	SECTION_END_DATE_SET,
	SECTION_NO_NEW_CUSTOMERS,
	SECTION_RENAMED,
	SECTION_SHUT_DOWN,
	SECTION_VERSIONS,
	SECTION_WORDS,
} from "../../consts/register-vocabulary.mjs";
import { renderAbout } from "../../features/about/about.mjs";
import {
	REGISTER_WORDS_ID,
	renderDateDial,
	renderDayAnnouncement,
	renderEntryContext,
	renderNextToGo,
	renderQuarters,
	renderSchedules,
	renderSearch,
	renderSectionHead,
	renderShutDownLine,
	renderSince,
	renderSoonKey,
	renderTiles,
	renderTimeRuler,
	renderVersions,
	renderYears,
	SECTION_CLASS,
} from "../../features/register/register.mjs";
import { renderHero } from "../../features/scene/scene.mjs";
import { renderDrawing } from "../content/drawings.mjs";
import {
	aboutWords,
	readRawWord,
	renderLabelledWord,
	renderWord,
	usedWordKeys,
} from "../content/locales.mjs";
import {
	aboutRecord,
	checkedDay,
	checkedDayField,
	schedules,
} from "../content/read-register.mjs";
import { registerRenderers } from "../content/register-presentation.mjs";
import { scriptFile, stylesheetFile } from "../paths.mjs";
import { renderAboutCredits, renderAwsReference } from "./about-credits.mjs";
import { renderDay, renderMonthYear } from "./date-text.mjs";
import { renderLeavingMark, renderOutwardLink } from "./entry-sources.mjs";
import { renderFoot } from "./foot-view.mjs";
import { renderRows } from "./render-entry-rows.mjs";

const renderPage = ({ presentation, buildStamp, navigation }) => {
	const { style } = presentation;
	const opening = buildReviewOpening(navigation.environment ?? {}, parameters);
	const hero = {
		recordedDay: presentation.recordedDay,
		recordedDayField: presentation.recordedDayField,
		renderDay,
		renderLabelledWord,
		renderDrawing,
		renderWord,
		logo: presentation.logo,
		slots: {
			next: () => renderNextToGo(presentation.next, registerRenderers),
			ruler: () => renderTimeRuler(presentation.ruler, renderMonthYear),
			dial: () => renderDateDial(presentation.dial, registerRenderers),
			tiles: () =>
				renderTiles({
					...presentation.tiles,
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
${opening ? `<script>${opening}</script>\n` : ""}<link rel="icon" href="${FAMILY_ADDRESS}logos/${LOGO_NAME}.svg">
<link rel="stylesheet" href="../${FAMILY_FONTS_PATH}">
<link rel="stylesheet" href="${stylesheetFile}">
<script type="application/json" id="${REGISTER_WORDS_ID}">${presentation.payload}</script>
<script src="../${FAMILY_PRESS_SOUND_PATH}" defer></script>
<script src="${scriptFile}" defer></script>
</head>
<body>
${renderDayAnnouncement()}
${renderBar(navigation.bar, {
	recordWord: (key) => {
		usedWordKeys.add(key);
	},
})}
${renderDrawing("sprite")}

<main>
${renderHero(hero)}
${renderSearch(registerRenderers)}

<div id="register">
${renderEntryContext(renderLabelledWord)}
<section class="${SECTION_CLASS} section-ends" id="${SECTION_END_DATE_SET}" aria-labelledby="${SECTION_END_DATE_SET}-title">
${renderSectionHead({ renderLabelledWord, sectionId: SECTION_END_DATE_SET, titleKey: SECTION_WORDS[SECTION_END_DATE_SET], meaningKey: "meaning.endDateSet", art: renderDrawing("group-ends") })}
<div class="section-body">
${renderQuarters(presentation.quarters, renderRows, renderLabelledWord)}
</div>
</section>

<section class="${SECTION_CLASS} section-no-new-customers" id="${SECTION_NO_NEW_CUSTOMERS}" aria-labelledby="${SECTION_NO_NEW_CUSTOMERS}-title">
${renderSectionHead({ renderLabelledWord, sectionId: SECTION_NO_NEW_CUSTOMERS, titleKey: SECTION_WORDS[SECTION_NO_NEW_CUSTOMERS], meaningKey: "meaning.noNewCustomers", art: renderDrawing("group-undated") })}
<div class="section-body">${renderSince(presentation.closed, renderRows, registerRenderers)}</div>
</section>

<section class="${SECTION_CLASS} group-section-shut-down" id="${SECTION_SHUT_DOWN}" aria-labelledby="${SECTION_SHUT_DOWN}-title">
${renderSectionHead({ renderLabelledWord, sectionId: SECTION_SHUT_DOWN, titleKey: SECTION_WORDS[SECTION_SHUT_DOWN], meaningKey: "meaning.shutDown", art: renderDrawing("group-shut-down") })}
<div class="section-body">
${renderShutDownLine()}
${renderYears(presentation.ended, renderRows, registerRenderers)}
</div>
</section>

<section class="${SECTION_CLASS} section-renamed" id="${SECTION_RENAMED}" aria-labelledby="${SECTION_RENAMED}-title">
${renderSectionHead({ renderLabelledWord, sectionId: SECTION_RENAMED, titleKey: SECTION_WORDS[SECTION_RENAMED], meaningKey: "meaning.renamed", art: renderDrawing("group-renamed") })}
<div class="section-body">${renderRows(presentation.renamed)}</div>
</section>

<section class="${SECTION_CLASS} section-versions" id="${SECTION_VERSIONS}" aria-labelledby="${SECTION_VERSIONS}-title">
${renderSectionHead({ renderLabelledWord, sectionId: SECTION_VERSIONS, titleKey: "group.versions", meaningKey: "meaning.versions", art: renderDrawing("group-versions"), extra: renderSchedules(schedules, registerRenderers) })}
<div class="section-body">${renderVersions(presentation.versions, renderRows, registerRenderers)}</div>
</section>
</div>
</main>

${renderFoot(buildStamp, navigation.foot, { siteFoot, renderDrawing, about: aboutWords, used: usedWordKeys, readRawWord, renderLeavingMark })}
${renderAbout({ about: aboutWords, product: PRODUCT_ID, record: aboutRecord, checkedDay, checkedDayField, renderDay, renderLabelledWord, renderWord, renderAboutCredits, renderAwsReference, renderOutwardLink })}
${renderNoticeHost(readRawWord)}
</body>
</html>
`;
};

export { renderPage };
