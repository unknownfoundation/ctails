// Read and validate Forest's page inputs in build order.
import { startPageLocales, ruleSheetWords } from "./content/locales.mjs";
import { startPageSettings } from "./content/page-settings.mjs";
import { startPageContent } from "./content/content.mjs";
import { startRuleSettings } from "./content/rules.mjs";
import { startPageData } from "./content/page-data.mjs";
import { startTableDimensions } from "./templates/table-dimensions.mjs";
import { startRuleExamples } from "./content/rule-examples.mjs";
import { startPageDrawings } from "./templates/compose-pages.mjs";
import { startEndReviews } from "./review-states/end-reviews.mjs";
import { startPageGameData } from "./content/game-data.mjs";
import { startTableReviews } from "./review-states/table-reviews.mjs";
import { requireValidRulesSheetWords } from "../features/rules/rules.mjs";

let pageInputsReady;
export function startPageInputs() {
	if (pageInputsReady) return;
	startPageLocales();
	startPageSettings();
	startPageContent();
	startRuleSettings();
	startPageData();
	startEndReviews();
	startTableDimensions();
	startRuleExamples();
	requireValidRulesSheetWords(ruleSheetWords);
	startPageGameData();
	startPageDrawings();
	startTableReviews();
	pageInputsReady = true;
}
