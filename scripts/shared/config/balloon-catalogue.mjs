// Compare emitted quiz membership with the converted catalogue.
import { REPOSITORY_LAYOUT } from "./repository-layout.mjs";

export const BALLOON_CATALOGUE = Object.freeze({
	dataFolder: REPOSITORY_LAYOUT.dataFolder,
	catalogueFile: "catalogue.json",
	areaFolder: "areas",
});
