// The stored inventory identifies the accepted delivery.
import { REPOSITORY_LAYOUT } from "../../shared/config/repository-layout.mjs";

const GOLDEN_INVENTORY_FILE = "golden.json";

export const GOLDEN_SETTINGS = Object.freeze({
	distributionRoots: Object.freeze({
		site: REPOSITORY_LAYOUT.distributionFolder,
	}),
	inventoryFile: GOLDEN_INVENTORY_FILE,
	buildScratchPrefix: "build-",
	completedFolder: "completed",
	npmCacheFolder: "npm-cache",
	sourceCopyFolder: "source",
	sourceFile: "source.tar",
	temporaryCopiesFolder: "temporary",
});
