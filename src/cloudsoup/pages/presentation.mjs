// Build-only readers stay here so feature entries also load in the browser.
import {
	renderFootScene,
	renderFoot as renderSiteFoot,
} from "../../shared/build/foot.mjs";
import { createAboutView } from "../features/about/about.mjs";
import { renderFoot } from "../features/foot/foot-view.mjs";
import { createMastheadView } from "../features/masthead/masthead.mjs";
import { renderPhoneHead } from "../features/phone-layers/phone-layers.mjs";
import { createReferencePage } from "../features/reference/reference.mjs";
import { createSearchMarkup } from "../features/search/search.mjs";
import { createServiceSigns } from "../shared/service-icon.mjs";
import { cardEvidenceAddresses } from "./card-evidence.mjs";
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
	ABOUT_WORDS,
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
import { CONFIG } from "./page-settings.mjs";
import {
	buildAreaPagePath,
	buildAwsIconPath,
	buildCardPagePath,
	buildRelativeAddress,
	HOME_PAGE,
	LOGO_PATH,
	SUNSET_PAGE,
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
	prepareSourceList,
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
const signs = createServiceSigns({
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

export const reference = createReferencePage(
	{
		...words,
		...addresses,
		...fields,
		CONFIG,
		areas,
		cardEvidenceAddresses,
		drawing,
		formatWordList,
		groupById,
		groupCycleById,
		prepareSourceList,
		renderCheckedDate,
		renderReason,
		renderSourceNamedByField,
		renderSunsetSource,
		resolveAreaCycle,
	},
	signs,
);

export const search = createSearchMarkup({
	...words,
	HOME_PAGE,
	SUNSET_PAGE,
	buildRelativeAddress,
	drawing,
	renderField,
	renderNamedSource,
	renderStatusMark: signs.renderStatusMark,
	renderSunsetSource,
});

export const masthead = createMastheadView({
	...addresses,
	renderLabelledWord,
	LOGO_PATH,
});
export const renderPagePhoneHead = () => renderPhoneHead({ ...words, drawing });
export const about = createAboutView({
	...fields,
	ABOUT_WORDS,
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
		ABOUT_WORDS,
		drawing,
		readRawWord,
		renderFootScene,
		renderLeavingMark,
		renderSiteFoot,
		usedWordKeys,
	});
