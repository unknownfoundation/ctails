// Read and validate Forest's page inputs in build order.
import { startPageLocales, ruleSheetWords } from "./locales.mjs";
import { startPageSettings } from "./page-settings.mjs";
import { startPageContent } from "./content.mjs";
import { startRuleSettings } from "./rules.mjs";
import { startPageData } from "./page-data.mjs";
import { startTableDimensions } from "./table-dimensions.mjs";
import { startRuleExamples } from "./rule-examples.mjs";
import { startPageDrawings } from "./compose-pages.mjs";
import { startEndReviews } from "./end-reviews.mjs";
import { startPageGameData } from "./game-data.mjs";
import { startTableReviews } from "./table-reviews.mjs";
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
