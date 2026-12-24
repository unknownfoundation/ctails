// Read and validate Forest's page inputs in build order.

import { readPageContent } from "./content/content.mjs";
import { buildGameDataInputs } from "./content/game-data.mjs";
import { readPageLocales } from "./content/locales.mjs";
import { buildPageData } from "./content/page-data.mjs";
import { readPageSettings } from "./content/page-settings.mjs";
import { readRuleExamples } from "./content/rule-examples.mjs";
import { readRuleSettings } from "./content/rules.mjs";
import { buildEndReviewRecords } from "./review-states/end-reviews.mjs";
import { buildTableReviewRecords } from "./review-states/table-reviews.mjs";
import { readPageDrawings } from "./templates/compose-pages.mjs";
import { buildTableDimensions } from "./templates/table-dimensions.mjs";

let pageInputsReady;

export const readPageInputs = () => {
	if (pageInputsReady) return;
	readPageLocales();
	readPageSettings();
	readPageContent();
	readRuleSettings();
	buildPageData();
	buildEndReviewRecords();
	buildTableDimensions();
	readRuleExamples();
	buildGameDataInputs();
	readPageDrawings();
	buildTableReviewRecords();
	pageInputsReady = true;
};
