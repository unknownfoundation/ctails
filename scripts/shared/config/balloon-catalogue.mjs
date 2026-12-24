// Compare emitted quiz membership with the converted catalogue and the product's quiz rules.
import { REPOSITORY_LAYOUT } from "./repository-layout.mjs";
import { PRODUCT_FEATURES } from "./product-features.mjs";

export const BALLOON_CATALOGUE = Object.freeze({
	dataFolder: REPOSITORY_LAYOUT.dataFolder,
	catalogueFile: "catalogue.json",
	areaFolder: "areas",
	rulesFile: PRODUCT_FEATURES.sourceFiles.quizRules,
});
