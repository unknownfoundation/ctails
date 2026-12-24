// Build-only readers stay here so feature entries also load in the browser.

import {
	MASTHEAD_HOME_CLASS,
	MASTHEAD_LOGO_CLASS,
	MAST_ID,
} from "../../consts/page-selectors.mjs";
import { formatHtmlText } from "../../../shared/markup/escape.mjs";
import { buildDomId } from "../../../shared/addresses/addresses.mjs";
import {
	renderFootScene,
	renderFoot as renderSiteFoot,
} from "../../../shared/build/foot.mjs";
import { writeBuildProblem } from "../../../shared/build/problems.mjs";
import { buildAboutView } from "../../features/about/about.mjs";
import { renderPhoneHead } from "../../features/drawer-and-search-layer/drawer-and-search-layer.mjs";
import { buildReferencePage } from "../../features/reference/reference.mjs";
import {
	buildRenderedSearchIndex,
	buildSearchMarkup,
} from "../../features/search/search.mjs";
import { PAGE_CONFIG } from "../config.mjs";
import { listCardEvidenceAddresses } from "../content/card-evidence.mjs";
import { readPageDrawings, renderDrawing } from "../content/drawings.mjs";
import {
	aboutWords,
	formatWordList,
	formatWordPair,
	readPageLocales,
	readRawWord,
	renderLabelledWord,
	renderWord,
	usedWordKeys,
} from "../content/locales.mjs";
import { readPageSettings, siteConfig } from "../content/page-settings.mjs";
import {
	groupCycleById,
	readPlateCycles,
	resolveAreaCycle,
} from "../content/plate-cycles.mjs";
import {
	areas,
	awsAddresses,
	bundledAssetCredits,
	groupById,
	readReference,
	siteIdentity,
	uncoveredEntries,
} from "../content/read-reference.mjs";
import {
	buildSectionSearchLink,
	buildSourceList,
	renderNamedSource,
	renderSourceNamedByField,
	renderSunsetSource,
} from "../content/sources.mjs";
import {
	buildAreaPagePath,
	buildAwsIconPath,
	buildCardPagePath,
	buildRelativeAddress,
	homePage,
	logoPath,
	sunsetPage,
} from "../paths.mjs";
import {
	readFieldWords,
	renderCheckedDate,
	renderConditionField,
	renderFieldDay,
	renderReason,
} from "./field-markup.mjs";
import { renderFoot } from "./foot-view.mjs";
import {
	renderLeavingMark,
	renderNamedOutwardLink,
	renderOutwardLink,
} from "./outward-links.mjs";
import { renderField } from "./render-field.mjs";
import { buildServiceSigns } from "./service-icon.mjs";

const words = { readRawWord, renderLabelledWord, renderWord };

const addresses = {
	buildRelativeAddress,
	buildAreaPagePath,
	buildCardPagePath,
};

const fields = {
	buildDomId,
	renderField,
	renderFieldDay,
	renderConditionField,
};

const LOGO_SIZE = 72;

export let reference, search, masthead, about;

let pageInputsReady;

let leavingMark;

const renderMastheadName = () =>
	`<span class="masthead-name">${renderLabelledWord("masthead.cloud", { attrs: ' class="masthead-cloud"' })} ${renderLabelledWord("bar.products.cloudsoup", { attrs: ' class="masthead-wordmark"' })}</span>`;

const renderMastheadLogo = (pagePath, isAnimated = false) =>
	`<img class="${MASTHEAD_LOGO_CLASS}"${isAnimated ? " data-animated-press" : ""} src="${formatHtmlText(buildRelativeAddress(pagePath, logoPath))}" alt="" width="${LOGO_SIZE}" height="${LOGO_SIZE}">`;

// The area's masthead is its heading, with the bowl raising the named letters.
const renderAreaMasthead = (pagePath, bowlNames) =>
	`<div class="mast" id="${MAST_ID}"><div class="masthead-block masthead-large ${MASTHEAD_HOME_CLASS}" data-bowl-names="${formatHtmlText(bowlNames.join(" "))}"><h1 class="masthead-content">${renderMastheadLogo(pagePath, true)}${renderMastheadName()}</h1></div></div>`;

// On a card the masthead links to the area's page.
const renderCardMasthead = (pagePath, area) =>
	`<div class="mast" id="${MAST_ID}"><div class="masthead-block masthead-large masthead-card"><a class="masthead-content" href="${formatHtmlText(buildRelativeAddress(pagePath, buildAreaPagePath(area.id)))}">${renderMastheadLogo(pagePath)}${renderMastheadName()}</a></div></div>`;

export const renderPagePhoneHead = () =>
	renderPhoneHead({ ...words, renderDrawing });

export const renderPageFoot = (pagePath, buildStamp, presentation) =>
	renderFoot({
		pagePath,
		buildStamp,
		presentation,
		markup: {
			aboutWords,
			renderDrawing,
			readRawWord,
			renderFootScene,
			renderLeavingMark,
			renderSiteFoot,
			usedWordKeys,
		},
	});

export const buildSearchPayload = (
	searchAreas = areas,
	uncovered = uncoveredEntries,
) => {
	return buildRenderedSearchIndex({
		areas: searchAreas,
		uncovered,
		home: homePage,
		resolveAreaCycle,
		renderServiceRow: reference.renderServiceRow,
		renderUncoveredService: search.renderUncoveredService,
	});
};

export const readPageInputs = () => {
	if (pageInputsReady) return { leavingMark };
	readPageDrawings();
	readPageLocales();
	readPageSettings();
	readReference();
	readPlateCycles();
	readFieldWords();
	const signs = buildServiceSigns({
		...words,
		...addresses,
		buildAwsIconPath,
		renderDrawing,
	});
	reference = buildReferencePage(
		{
			...words,
			...addresses,
			...fields,
			reportProblem: writeBuildProblem,
			siteConfig,
			areas,
			listCardEvidenceAddresses,
			renderDrawing,
			formatWordList,
			groupById,
			groupCycleById,
			buildSourceList,
			buildSectionSearchLink: (section) =>
				buildSectionSearchLink(section, readRawWord),
			renderCheckedDate,
			renderReason,
			renderSourceNamedByField,
			renderSunsetSource,
			resolveAreaCycle,
		},
		signs,
	);

	search = buildSearchMarkup({
		loaderPath: PAGE_CONFIG.dist.files[0],
		searchPartName: PAGE_CONFIG.parts.files[0].name,
		...words,
		homePage,
		sunsetPage,
		buildRelativeAddress,
		renderDrawing,
		renderField,
		renderNamedSource,
		renderStatusMark: signs.renderStatusMark,
		renderSunsetSource,
	});

	masthead = { renderAreaMasthead, renderCardMasthead };
	about = buildAboutView({
		...fields,
		aboutWords,
		awsAddresses,
		bundledAssetCredits,
		formatWordPair,
		renderLabelledWord,
		renderNamedOutwardLink,
		renderNamedSource,
		renderOutwardLink,
		siteIdentity,
	});
	// Every outward link uses the same silhouette, painted in the link's own colour.
	leavingMark = encodeURIComponent(renderDrawing("leaving-mark"));
	pageInputsReady = true;
	return { leavingMark };
};
