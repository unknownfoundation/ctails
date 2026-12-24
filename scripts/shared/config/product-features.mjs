// Product features follow the authored files that provide them.
import { REPOSITORY_LAYOUT } from "./repository-layout.mjs";

const config = REPOSITORY_LAYOUT.configurationFolder;

export const PRODUCT_FEATURES = Object.freeze({
	layout: REPOSITORY_LAYOUT,
	sourceFiles: Object.freeze({
		gameRules: `${config}/rules`,
		owlLines: "locales/owl.mjs",
		quizCatalogue: "features/quiz/adapters/catalogue-reader.mjs",
		quizRules: "features/quiz/config/quiz-rules.mjs",
		reference: "build/content/read-reference.mjs",
		rulesSheet: "features/rules/engine/rule-sheet.mjs",
		screenBreakpoints: `${config}/screen-classes.mjs`,
		table: `${config}/table-layout/table.mjs`,
	}),
	dataFiles: Object.freeze({
		convertedRecords: "source.json",
		schemas: "content",
	}),
	anyFeature: Object.freeze({
		rules: ["gameRules", "quizRules"],
	}),
});
