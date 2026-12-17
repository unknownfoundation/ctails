// Compare emitted quiz membership with the converted catalogue and the product's quiz rules.
import { REPOSITORY_LAYOUT } from "./repository-layout.mjs";

export const BALLOON_CATALOGUE = Object.freeze({
	dataFolder: REPOSITORY_LAYOUT.dataFolder,
	catalogueFile: "catalogue.json",
	areaFolder: "areas",
	rulesFile: REPOSITORY_LAYOUT.configurationFolder + "/quiz-rules.mjs",
});
