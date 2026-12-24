// Build-only readers stay here so feature entries also load in the browser.
import {
	renderFootScene,
	renderFoot as renderSiteFoot,
} from "../../shared/build/foot.mjs";
import { buildAboutView } from "../features/about/about.mjs";
import { renderFoot } from "./foot-view.mjs";
import { buildMastheadView } from "../features/masthead/masthead.mjs";
import { renderPhoneHead } from "../features/drawer-and-search-layer/drawer-and-search-layer.mjs";
import { buildReferencePage } from "../features/reference/reference.mjs";
import { buildSearchMarkup } from "../features/search/search.mjs";
import { buildServiceSigns } from "./service-icon.mjs";
import { listCardEvidenceAddresses } from "./card-evidence.mjs";
import { drawing } from "./drawings.mjs";
import {
	buildDomId,
	renderCheckedDate,
	renderConditionField,
	renderField,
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
} from "./locales.mjs";
import {
	renderLeavingMark,
	renderNamedOutwardLink,
	renderOutwardLink,
} from "./outward-links.mjs";
import { config } from "./page-settings.mjs";
import {
	buildAreaPagePath,
	buildAwsIconPath,
	buildCardPagePath,
	buildRelativeAddress,
	homePage,
	logoPath,
	sunsetPage,
} from "./paths.mjs";
import { groupCycleById, resolveAreaCycle } from "./plate-cycles.mjs";
import {
	areas,
	awsAddresses,
	bundledAssets,
	groupById,
	siteIdentity,
} from "./read-reference.mjs";
import {
	buildSourceList,
	renderNamedSource,
	renderSourceNamedByField,
	renderSunsetSource,
} from "./sources.mjs";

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
		config,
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
	renderFoot(pagePath, buildStamp, templatePath, {
		aboutWords,
		drawing,
		readRawWord,
		renderFootScene,
		renderLeavingMark,
		renderSiteFoot,
		usedWordKeys,
	});
