// Build-only readers stay here so feature entries also load in the browser.
import { PAGE_CONFIG } from "../config.mjs";
import {
	renderFootScene,
	renderFoot as renderSiteFoot,
} from "../../../shared/build/foot.mjs";
import { buildAboutView } from "../../features/about/about.mjs";
import { renderFoot } from "./foot-view.mjs";
import { buildMastheadView } from "../../features/masthead/masthead.mjs";
import { renderPhoneHead } from "../../features/drawer-and-search-layer/drawer-and-search-layer.mjs";
import { buildReferencePage } from "../../features/reference/reference.mjs";
import { buildSearchMarkup } from "../../features/search/search.mjs";
import { buildServiceSigns } from "./service-icon.mjs";
import { listCardEvidenceAddresses } from "../content/card-evidence.mjs";
import { drawing } from "../content/drawings.mjs";
import { buildDomId } from "../../../shared/addresses/addresses.mjs";
import { renderField } from "./render-field.mjs";
import {
	renderCheckedDate,
	renderConditionField,
	renderFieldDay,
	renderReason,
} from "./field-markup.mjs";
import {
	aboutWords,
	formatWordList,
	formatWordPair,
	readRawWord,
	renderLabelledWord,
	renderWord,
	usedWordKeys,
} from "../content/locales.mjs";
import {
	renderLeavingMark,
	renderNamedOutwardLink,
	renderOutwardLink,
} from "./outward-links.mjs";
import { siteConfig } from "../content/page-settings.mjs";
import {
	buildAreaPagePath,
	buildAwsIconPath,
	buildCardPagePath,
	buildRelativeAddress,
	homePage,
	logoPath,
	sunsetPage,
} from "../paths.mjs";
import { groupCycleById, resolveAreaCycle } from "../content/plate-cycles.mjs";
import {
	areas,
	awsAddresses,
	bundledAssets,
	groupById,
	siteIdentity,
} from "../content/read-reference.mjs";
import {
	buildSourceList,
	renderNamedSource,
	renderSourceNamedByField,
	renderSunsetSource,
} from "../content/sources.mjs";

const words = { readRawWord, renderLabelledWord, renderWord };
const addresses = {
	buildRelativeAddress,
	buildAreaPagePath,
	buildCardPagePath,
};
const signs = buildServiceSigns({
	...words,
	...addresses,
	buildAwsIconPath,
	drawing,
});
const fields = {
	buildDomId,
	renderField,
	renderFieldDay,
	renderConditionField,
};

export const reference = buildReferencePage(
	{
		...words,
		...addresses,
		...fields,
		siteConfig,
		areas,
		listCardEvidenceAddresses,
		drawing,
		formatWordList,
		groupById,
		groupCycleById,
		buildSourceList,
		renderCheckedDate,
		renderReason,
		renderSourceNamedByField,
		renderSunsetSource,
		resolveAreaCycle,
	},
	signs,
);

export const search = buildSearchMarkup({
	loaderPath: PAGE_CONFIG.dist.files[0],
	searchPartName: PAGE_CONFIG.parts.files[0].name,
	...words,
	homePage,
	sunsetPage,
	buildRelativeAddress,
	drawing,
	renderField,
	renderNamedSource,
	renderStatusMark: signs.renderStatusMark,
	renderSunsetSource,
});

export const masthead = buildMastheadView({
	...addresses,
	renderLabelledWord,
	logoPath,
});
export const renderPagePhoneHead = () => renderPhoneHead({ ...words, drawing });
export const about = buildAboutView({
	...fields,
	aboutWords,
	awsAddresses,
	bundledAssets,
	formatWordPair,
	renderLabelledWord,
	renderNamedOutwardLink,
	renderNamedSource,
	renderOutwardLink,
	siteIdentity,
});

export const renderPageFoot = (pagePath, buildStamp, templatePath) =>
	renderFoot({
		pagePath,
		buildStamp,
		templatePath,
		markup: {
			aboutWords,
			drawing,
			readRawWord,
			renderFootScene,
			renderLeavingMark,
			renderSiteFoot,
			usedWordKeys,
		},
	});
