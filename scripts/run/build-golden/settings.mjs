// The stored inventory identifies the accepted delivery.
import { REPOSITORY_LAYOUT } from "../../shared/config/repository-layout.mjs";
import { REPORT_ROOT } from "../../shared/config/report-folders.mjs";

const GOLDEN_INVENTORY_FILE = "golden.json";

export const GOLDEN_SETTINGS = Object.freeze({
	distributionRoots: Object.freeze({
		site: REPOSITORY_LAYOUT.distributionFolder,
	}),
	goldenPath: `${REPORT_ROOT}/build-golden/${GOLDEN_INVENTORY_FILE}`,
	saveScratchPrefix: "save-",
	inventoryFile: GOLDEN_INVENTORY_FILE,
	acceptedBuildPrefix: "accepted-build-",
	buildScratchPrefix: "build-",
	completedFolder: "completed",
	npmCacheFolder: "npm-cache",
	sourceCopyFolder: "source",
	sourceFile: "source.tar",
	temporaryCopiesFolder: "temporary",
});
