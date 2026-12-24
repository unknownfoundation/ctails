// Read and validate Forest's page inputs in build order.
import { initializePageLocales } from "./locales.mjs";
import { initializePageSettings } from "./page-settings.mjs";
import { initializePageContent } from "./content.mjs";
import { initializeRuleSettings } from "./rules.mjs";
import { initializePageData } from "./page-data.mjs";
import { initializeTableDimensions } from "./table-dimensions.mjs";
import { initializeRuleExamples } from "./rule-examples.mjs";
import { initializePageDrawings } from "./pages.mjs";
import { initializeEndReviews } from "./end-reviews.mjs";
import { initializePageGameData } from "./game-data.mjs";
import { initializeTableReviews } from "./table-reviews.mjs";
import { validateRulesSheetWords } from "../features/rules/views/rules.mjs";
import { initializeTableSetupView } from "../features/setup/views/table-setup.mjs";

let pageInputsReady;
export function initializePageInputs() {
	if (pageInputsReady) return;
	initializePageLocales();
	initializePageSettings();
	initializePageContent();
	initializeRuleSettings();
	initializePageData();
	initializeEndReviews();
	initializeTableDimensions();
	initializeRuleExamples();
	validateRulesSheetWords();
	initializeTableSetupView();
	initializePageGameData();
	initializePageDrawings();
	initializeTableReviews();
	pageInputsReady = true;
}
