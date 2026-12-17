// A stage has one executable address regardless of its caller.
import { REPOSITORY_LAYOUT } from "../../shared/config/repository-layout.mjs";

export const BUILD_STAGES = Object.freeze({
	distributionFolder: REPOSITORY_LAYOUT.distributionFolder,
	pages: "scripts/build/render-pages/render-pages.mjs",
	styles: "scripts/build/stylesheets/stylesheets.mjs",
	browser: "scripts/build/browser-scripts/browser-scripts.mjs",
	delivery: "scripts/build/distribution/distribution.mjs",
});
