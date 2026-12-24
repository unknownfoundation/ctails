// Deletes the private build inventory before publishing the site.
import { REPOSITORY_LAYOUT } from "../../shared/config/repository-layout.mjs";
import { unlinkSync } from "node:fs";
import { join } from "node:path";
import { ROOT } from "../../../src/shared/build/source-files.mjs";

export const removeBuildInventory = ({
	root = ROOT,
	unlink = unlinkSync,
} = {}) => {
	try {
		unlink(
			join(
				root,
				REPOSITORY_LAYOUT.distributionFolder,
				REPOSITORY_LAYOUT.buildInventoryFile,
			),
		);
	} catch (error) {
		if (error.code !== "ENOENT") throw error;
	}
};

if (import.meta.main) removeBuildInventory();
