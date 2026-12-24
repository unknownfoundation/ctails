// Product features follow the authored files that provide them.
import { REPOSITORY_LAYOUT } from "./repository-layout.mjs";
import { SITES } from "../../../src/sites.mjs";

const config = REPOSITORY_LAYOUT.configurationFolder;

export const PRODUCT_FEATURES = Object.freeze({
	layout: REPOSITORY_LAYOUT,
	sourceFiles: Object.freeze({
		convertedRecords: `${config}/records`,
		schemas: `${config}/records/content`,
		gameRules: `${config}/rules`,
		owlLines: "locales/owl.mjs",
		quizCatalogue: "features/quiz/adapters/catalogue-reader.mjs",
		quizRules: "features/quiz/config/quiz-rules.mjs",
		reference: "build/content/read-reference.mjs",
		rulesSheet: "features/rules/views/rules.mjs",
		screenBreakpoints: `${config}/screen-classes.mjs`,
		table: `${config}/table-layout/table.mjs`,
	}),
	anyFeature: Object.freeze({
		rules: ["gameRules", "quizRules"],
	}),
});

export const isConvertedRecordPath = (path) =>
	path.startsWith(PRODUCT_FEATURES.layout.sourcePrefix) &&
	Object.hasOwn(SITES, path.split("/")[1]) &&
	path
		.split("/")
		.slice(2)
		.join("/")
		.startsWith(`${PRODUCT_FEATURES.sourceFiles.convertedRecords}/`);
